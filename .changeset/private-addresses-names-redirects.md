---
"dvb-i-validator": patch
---

Refuse private addresses that a retrieval reaches through a host name or a redirect, when `allowPrivateAddresses` is off (#364). A host name is refused when any of its addresses is private, at the time it is connected to, and each redirect is checked as a URL is. It adds the dependency `undici`.
