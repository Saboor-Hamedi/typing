Please make sure you have the correct access rights
and the repository exists.
node:internal/errors:999
const err = new Error(message);
^

Error: Command failed: git push origin master
at genericNodeError (node:internal/errors:999:15)
at wrappedFn (node:internal/errors:544:14)
at checkExecSyncError (node:child_process:942:11)
at execFileSync (node:child_process:978:15)
at run (file:///B:/electron/typingZ/scripts/publish.mjs:32:3)
at file:///B:/electron/typingZ/scripts/publish.mjs:154:1
at ModuleJob.run (node:internal/modules/esm/module_job:569:25)
at async node:internal/modules/esm/loader:650:26
at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:101:5) {
status: 128,
signal: null,
output: [ null, null, null ],
pid: 16244,
stdout: null,
stderr: null
}

Node.js v26.8.1
