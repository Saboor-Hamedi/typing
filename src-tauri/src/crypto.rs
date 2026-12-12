use std::fmt;
use std::fs;
use std::path::Path;

use aes_gcm::{
    aead::{Aead, KeyInit, Payload},
    Aes256Gcm, Key, Nonce,
};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use zeroize::Zeroizing;

pub const KEY_VERSION_V2: i64 = 2;
const KEY_FILE_NAME: &str = ".tz_level.key";
const SECRET_LEN: usize = 32;
const NONCE_LEN: usize = 12;
pub const RECORD_ID_LEN: usize = 16;

// Legacy v1 key retained strictly for one-time migration from schema v1 -> v2.
const LEGACY_V1_KEY: &[u8; 32] = b"TypingZone-Levels-Key-2026-00001";

#[derive(Debug, Serialize, Deserialize, Default, Clone, PartialEq)]
pub struct LevelProgress {
    pub best_wpm: f64,
    pub best_accuracy: f64,
    pub attempts: i64,
    pub completed_at: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone, PartialEq)]
pub struct LevelAttemptPayload {
    pub wpm: f64,
    pub accuracy: f64,
    pub passed: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CryptoError {
    KeyIo(String),
    Entropy(String),
    Serialization(String),
    Tampered(String),
}

impl fmt::Display for CryptoError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            CryptoError::KeyIo(msg) => write!(f, "Level key storage error: {msg}"),
            CryptoError::Entropy(msg) => write!(f, "Randomness error: {msg}"),
            CryptoError::Serialization(msg) => write!(f, "Serialization error: {msg}"),
            CryptoError::Tampered(msg) => write!(f, "Level integrity check failed: {msg}"),
        }
    }
}

impl std::error::Error for CryptoError {}

pub struct LevelVault {
    master_key: Zeroizing<[u8; 32]>,
}

fn app_domain_pepper() -> [u8; 32] {
    // Derived at runtime from domain constants rather than embedding a raw ASCII key string.
    let mut hasher = Sha256::new();
    hasher.update(b"com.typingzone.app");
    hasher.update([0x54, 0x5a, 0x2d, 0x56, 0x32, 0x2d, 0x4b, 0x44, 0x46]);
    hasher.update(b"level-progress-aead-vault");
    hasher.finalize().into()
}

fn derive_master_key(install_secret: &[u8; SECRET_LEN]) -> Zeroizing<[u8; 32]> {
    let mut hasher = Sha256::new();
    hasher.update(b"typingzone:v2:master-key:");
    hasher.update(app_domain_pepper());
    hasher.update(install_secret);
    Zeroizing::new(hasher.finalize().into())
}

fn derive_subkey(master_key: &[u8; 32], purpose: &[u8]) -> Zeroizing<[u8; 32]> {
    let mut hasher = Sha256::new();
    hasher.update(b"typingzone:v2:subkey:");
    hasher.update(purpose);
    hasher.update(b":");
    hasher.update(master_key);
    Zeroizing::new(hasher.finalize().into())
}

fn level_aad(level: i64) -> Vec<u8> {
    format!("typingzone:v2:level:{level}").into_bytes()
}

fn attempt_aad(level: i64, record_id: &[u8]) -> Vec<u8> {
    let mut aad = format!("typingzone:v2:attempt:{level}:").into_bytes();
    aad.extend_from_slice(record_id);
    aad
}

pub fn random_record_id() -> Result<[u8; RECORD_ID_LEN], CryptoError> {
    let mut id = [0u8; RECORD_ID_LEN];
    getrandom::fill(&mut id).map_err(|e| CryptoError::Entropy(e.to_string()))?;
    Ok(id)
}

impl LevelVault {
    pub fn load_or_create(data_dir: &Path) -> Result<Self, CryptoError> {
        let key_path = data_dir.join(KEY_FILE_NAME);
        let secret: Zeroizing<[u8; SECRET_LEN]> = if key_path.exists() {
            let bytes = fs::read(&key_path).map_err(|e| CryptoError::KeyIo(e.to_string()))?;
            if bytes.len() != SECRET_LEN {
                return Err(CryptoError::KeyIo(format!(
                    "Invalid key length ({} bytes)",
                    bytes.len()
                )));
            }
            let mut arr = [0u8; SECRET_LEN];
            arr.copy_from_slice(&bytes);
            Zeroizing::new(arr)
        } else {
            let mut arr = [0u8; SECRET_LEN];
            getrandom::fill(&mut arr).map_err(|e| CryptoError::Entropy(e.to_string()))?;
            let secret = Zeroizing::new(arr);

            let tmp_path = data_dir.join(format!("{KEY_FILE_NAME}.tmp"));
            fs::write(&tmp_path, secret.as_ref())
                .map_err(|e| CryptoError::KeyIo(e.to_string()))?;

            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;
                let _ = fs::set_permissions(&tmp_path, fs::Permissions::from_mode(0o600));
            }

            if let Err(rename_err) = fs::rename(&tmp_path, &key_path) {
                let _ = fs::remove_file(&tmp_path);
                // If another process created it concurrently, fail loudly instead of clobbering.
                return Err(CryptoError::KeyIo(rename_err.to_string()));
            }
            secret
        };

        Ok(Self {
            master_key: derive_master_key(&secret),
        })
    }

    #[cfg(test)]
    pub fn from_secret(secret: [u8; SECRET_LEN]) -> Self {
        Self {
            master_key: derive_master_key(&secret),
        }
    }

    pub fn encrypt_level_progress(
        &self,
        level: i64,
        progress: &LevelProgress,
    ) -> Result<(Vec<u8>, Vec<u8>), CryptoError> {
        let subkey = derive_subkey(&self.master_key, b"levels");
        let plaintext =
            serde_json::to_vec(progress).map_err(|e| CryptoError::Serialization(e.to_string()))?;
        let aad = level_aad(level);
        encrypt_aead(&subkey, &plaintext, &aad)
    }

    pub fn decrypt_level_progress(
        &self,
        level: i64,
        ciphertext: &[u8],
        nonce_bytes: &[u8],
    ) -> Result<LevelProgress, CryptoError> {
        let subkey = derive_subkey(&self.master_key, b"levels");
        let aad = level_aad(level);
        let plaintext = decrypt_aead(&subkey, ciphertext, nonce_bytes, &aad)?;
        serde_json::from_slice(&plaintext)
            .map_err(|_| CryptoError::Tampered("Corrupted level payload".to_string()))
    }

    pub fn encrypt_level_attempt(
        &self,
        level: i64,
        record_id: &[u8; RECORD_ID_LEN],
        attempt: &LevelAttemptPayload,
    ) -> Result<(Vec<u8>, Vec<u8>), CryptoError> {
        let subkey = derive_subkey(&self.master_key, b"level_attempts");
        let plaintext =
            serde_json::to_vec(attempt).map_err(|e| CryptoError::Serialization(e.to_string()))?;
        let aad = attempt_aad(level, record_id);
        encrypt_aead(&subkey, &plaintext, &aad)
    }

    #[cfg(test)]
    pub fn decrypt_level_attempt(
        &self,
        level: i64,
        record_id: &[u8],
        ciphertext: &[u8],
        nonce_bytes: &[u8],
    ) -> Result<LevelAttemptPayload, CryptoError> {
        if record_id.len() != RECORD_ID_LEN {
            return Err(CryptoError::Tampered("Invalid attempt record id".to_string()));
        }
        let subkey = derive_subkey(&self.master_key, b"level_attempts");
        let aad = attempt_aad(level, record_id);
        let plaintext = decrypt_aead(&subkey, ciphertext, nonce_bytes, &aad)?;
        serde_json::from_slice(&plaintext)
            .map_err(|_| CryptoError::Tampered("Corrupted attempt payload".to_string()))
    }
}

fn encrypt_aead(
    key_bytes: &[u8; 32],
    plaintext: &[u8],
    aad: &[u8],
) -> Result<(Vec<u8>, Vec<u8>), CryptoError> {
    let key = Key::<Aes256Gcm>::from_slice(key_bytes);
    let cipher = Aes256Gcm::new(key);
    let mut nonce_bytes = [0u8; NONCE_LEN];
    getrandom::fill(&mut nonce_bytes).map_err(|e| CryptoError::Entropy(e.to_string()))?;
    let nonce = Nonce::from_slice(&nonce_bytes);
    let ciphertext = cipher
        .encrypt(
            nonce,
            Payload {
                msg: plaintext,
                aad,
            },
        )
        .map_err(|_| CryptoError::Serialization("AEAD encryption failed".to_string()))?;
    Ok((ciphertext, nonce_bytes.to_vec()))
}

fn decrypt_aead(
    key_bytes: &[u8; 32],
    ciphertext: &[u8],
    nonce_bytes: &[u8],
    aad: &[u8],
) -> Result<Vec<u8>, CryptoError> {
    if nonce_bytes.len() != NONCE_LEN || ciphertext.is_empty() {
        return Err(CryptoError::Tampered("Invalid ciphertext or nonce length".to_string()));
    }
    let key = Key::<Aes256Gcm>::from_slice(key_bytes);
    let cipher = Aes256Gcm::new(key);
    let nonce = Nonce::from_slice(nonce_bytes);
    cipher
        .decrypt(
            nonce,
            Payload {
                msg: ciphertext,
                aad,
            },
        )
        .map_err(|_| CryptoError::Tampered("Authentication tag mismatch".to_string()))
}

pub fn decrypt_legacy_v1_progress(
    ciphertext: &[u8],
    nonce_bytes: &[u8],
) -> Result<LevelProgress, CryptoError> {
    if nonce_bytes.len() != NONCE_LEN || ciphertext.is_empty() {
        return Err(CryptoError::Tampered("Invalid legacy v1 blob".to_string()));
    }
    let key = Key::<Aes256Gcm>::from_slice(LEGACY_V1_KEY);
    let cipher = Aes256Gcm::new(key);
    let nonce = Nonce::from_slice(nonce_bytes);
    let plaintext = cipher
        .decrypt(nonce, ciphertext)
        .map_err(|_| CryptoError::Tampered("Legacy v1 decrypt failed".to_string()))?;
    serde_json::from_slice(&plaintext)
        .map_err(|_| CryptoError::Tampered("Legacy v1 JSON invalid".to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn load_or_create_persists_key_and_rejects_corrupt_key_file() {
        let dir = std::env::temp_dir().join(format!(
            "typingzone-vault-test-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let vault1 = LevelVault::load_or_create(&dir).expect("create vault");
        let progress = LevelProgress {
            best_wpm: 72.0,
            best_accuracy: 98.5,
            attempts: 4,
            completed_at: Some("2026-06-01T00:00:00Z".into()),
        };
        let (ct, nonce) = vault1.encrypt_level_progress(5, &progress).unwrap();

        // Reloading from same directory derives identical key
        let vault2 = LevelVault::load_or_create(&dir).expect("reload vault");
        let decoded = vault2.decrypt_level_progress(5, &ct, &nonce).unwrap();
        assert_eq!(decoded, progress);

        // Wrong level AAD fails
        assert!(vault2.decrypt_level_progress(6, &ct, &nonce).is_err());

        // Different install secret cannot decrypt
        let other = LevelVault::from_secret([0x99; 32]);
        assert!(other.decrypt_level_progress(5, &ct, &nonce).is_err());

        // Corrupted key file length is rejected
        fs::write(dir.join(KEY_FILE_NAME), b"too-short").unwrap();
        assert!(LevelVault::load_or_create(&dir).is_err());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn levels_and_attempts_use_distinct_subkeys_and_aad() {
        let vault = LevelVault::from_secret([0x11; 32]);
        let record_id = [0xAA; RECORD_ID_LEN];
        let attempt = LevelAttemptPayload {
            wpm: 65.0,
            accuracy: 97.5,
            passed: true,
            created_at: "2026-06-01T00:00:00Z".into(),
        };

        let (ct, nonce) = vault.encrypt_level_attempt(3, &record_id, &attempt).unwrap();
        assert_eq!(
            vault.decrypt_level_attempt(3, &record_id, &ct, &nonce).unwrap(),
            attempt
        );
        // Cross-record replay fails
        let other_id = [0xBB; RECORD_ID_LEN];
        assert!(vault.decrypt_level_attempt(3, &other_id, &ct, &nonce).is_err());
        // Cross-table replay fails
        assert!(vault.decrypt_level_progress(3, &ct, &nonce).is_err());
    }
}
