// Registers the TS resolve hook for running .ts sources directly in Node.
import { register } from 'node:module'
import { pathToFileURL } from 'node:url'

register('./ts-resolve.mjs', pathToFileURL(import.meta.filename))
