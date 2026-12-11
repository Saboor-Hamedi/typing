import { freePort } from './lib/ports.mjs'

const port = Number(process.argv[2] ?? 1420)
if (!freePort(port)) process.exit(1)
