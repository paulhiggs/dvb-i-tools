/**
 * robots.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * robots.txt (RFC 9309) of both servers: asks crawlers not to follow links to the endpoints, as each request for one can
 * start a validation, which retrieves other documents, or reload the registry. The /markets page can be indexed
 */

import express from "express"

export const ROBOTS_ROUTE = "/robots.txt";

// each is a prefix: /validate_ is every /validate_* endpoint
const DISALLOWED = ["/check", "/validate_", "/query", "/reload", "/stats", "/langs"];
const ROBOTS_TXT = `User-agent: *\n${DISALLOWED.map((path) => `Disallow: ${path}\n`).join("")}`;

export const sendRobots = (_req: express.Request, res: express.Response): void => {
	res.set("Cache-Control", "public, max-age=86400").type("text/plain").send(ROBOTS_TXT);
};
