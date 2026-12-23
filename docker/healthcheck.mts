/**
 * healthcheck.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The HEALTHCHECK of the Docker image (issue #297): asks /healthz over HTTPS when the server has a key and certificate, and
 * over HTTP otherwise (when it has one, HTTP only redirects to HTTPS). It exits with 0 when the server answers 200 (ok), and 1
 * when it is starting, stopping or does not answer. The ports are those of the image (3030 and 3031). The certificate may be
 * self-signed, so it is not verified.
 */
import { existsSync } from "node:fs"
import { get as httpGet } from "node:http"
import type { ClientRequest } from "node:http"
import { get as httpsGet } from "node:https"
import { join } from "node:path"

const program = join(import.meta.dirname, "..")
const https = existsSync(join(program, "selfsigned.key")) && existsSync(join(program, "selfsigned.crt"))

const options = { host: "127.0.0.1", path: "/healthz", timeout: 4000 }
const request: ClientRequest = https ? httpsGet({ ...options, port: 3031, rejectUnauthorized: false }) : httpGet({ ...options, port: 3030 })
request.on("response", (response) => process.exit(response.statusCode == 200 ? 0 : 1))
request.on("timeout", () => request.destroy(new Error("timeout")))
request.on("error", () => process.exit(1))
