# Examples of use

Annotated examples of each endpoint of the validator, by `GET` and by `POST`, with what comes back. The [README](README.md) is the reference for the meaning of every option and code; this file shows what a request looks like.

The results shown are abbreviated, from a local server on 30 November 2026. They were taken from real, public documents: a service list, the content guide server it refers to, a service list registry and some XML AITs. In this file their hosts are replaced by illustrative ones under `example.tv` (`servicelist.example.tv`, `cg.example.tv`, `registry.example.tv`, `apps.example.tv`), so replace them with the URLs of the documents you want to validate. The results of real documents change as the documents do.

- [Running a server for the examples](#running-a-server-for-the-examples)
- [GET and POST](#get-and-post)
- [Service lists: `/validate_sl`](#service-lists-validate_sl)
- [Content guides: `/validate_cg`](#content-guides-validate_cg)
- [Service list registry responses: `/validate_slr`](#service-list-registry-responses-validate_slr)
- [Playlists: `/validate_pl`](#playlists-validate_pl)
- [XML AITs: `/validate_ait`](#xml-aits-validate_ait)
- [Images: `/validate_image`](#images-validate_image)
- [The form: `/check`](#the-form-check)
- [The registry: `/query`](#the-registry-query)
- [`/markets`, `/reload`, `/stats`, `/langs`, `/healthz` and `/robots.txt`](#markets-reload-stats-langs-healthz-and-robotstxt)
- [Errors a client will meet](#errors-a-client-will-meet)

## Running a server for the examples

```sh
node --conditions=source all-in-one.ts --port 3555 --allow_traversal
```

- `--allow_traversal` is needed for the examples that traverse (see [Traversal](README.md#traversal)).
- `all-in-one.local.json` raises the timeout of a retrieval from its default of 3 seconds, which can be too short for a large service list (the one used here is about 500 KB). With the default, its validation gave `"parseErr": ["timeout after 3000ms retrieving https://servicelist.example.tv/service-list"]`:

  ```json
  {
  	"fetch": { "timeoutMs": 15000 }
  }
  ```

  (see [Configuration files](README.md#configuration-files)).

The examples use `<server>` for `http://localhost:3555`.

## GET and POST

Each `/validate_*` endpoint takes the document in one of two ways, with the same query string ([GET and POST](README.md#get-and-post), issue #163):

| | `GET` | `POST` |
|---|---|---|
| the document | retrieved from `url=` | the body of the request, with `Content-Type: application/xml` |
| `url=` | the URL to retrieve | the URL the document was requested with: **never retrieved**, but it gives the request that some rules depend on |
| the response | its `Content-Type` (and caching, for a Template AIT) is checked: `RSP001`, `RSP003`, `AIT020`, `AIT021` ([The response of a document](README.md#the-response-of-a-document)) | none, so these are not checked |
| every other choice | the query | the query |

A `GET` is easiest with `curl -G`, which encodes each `--data-urlencode` parameter and adds it to the query:

```sh
curl -G "<server>/validate_sl_json" \
     --data-urlencode "url=https://servicelist.example.tv/service-list" \
     --data-urlencode "images=no"
```

A `POST` sends the document as the body. Its `url=`, if given, has to be encoded in the URL, as `-G` cannot be used with a body:

```sh
curl -X POST -H "Content-Type: application/xml" --data-binary @sl.xml \
     "<server>/validate_sl_json?url=https%3A%2F%2Fservicelist.example.tv%2Fsl.xml&images=no"
```

What `url=` gives a `POST` (as it does a `GET`):
- the `image_variant` of the request ([Image variants](README.md#image-variants))
- for a Box Set Contents request, its `format` ([The format of a Box Set Contents request](README.md#the-format-of-a-box-set-contents-request))
- for a paginated content guide request, its `page_size` ([The size of a page](README.md#the-size-of-a-page))
- for a service list, the URL that the image variants a market requires are requested from (`MKT014`)

A `POST` without `url=` has no request, so none of these are known. When one of them applies to the document, its results say which checks were not made, as `checksNotMade` (issue #271). This is not a finding, and is not counted. E.g. for the grouped Box Set Contents example below sent without `url=`:

```json
"checksNotMade": [
	"the format of the Box Set Contents request, of which a paginated response has only one <GroupInformation> (GIC113)",
	"the box set and the type of the request (REQ007, REQ009)"
]
```

The `X-` headers that a `POST` used before (`X-market`, `X-images`, `X-traverse`, …) are deprecated, but still read when the query does not have the parameter. These two requests are the same:

```sh
curl -X POST -H "Content-Type: application/xml" --data-binary @sl.xml "<server>/validate_sl_json?market=DE"
curl -X POST -H "Content-Type: application/xml" -H "X-market: DE" --data-binary @sl.xml "<server>/validate_sl_json"   # deprecated
```

## Service lists: `/validate_sl`

### A service list, by GET

```sh
curl -G "<server>/validate_sl_json" \
     --data-urlencode "url=https://servicelist.example.tv/service-list" \
     --data-urlencode "images=no"
```

`200`, `application/json`:

```json
{
	"fatals": 0, "errors": 5, "warnings": 41, "informationals": 2, "suppressed": 0,
	"timing": { "durationMs": 407, "documentsTraversed": 0, "resourcesRetrieved": 0, "imagesChecked": 0, "requests": 0, "timeouts": 0, "errors": 0, "hosts": [] }
}
```

- `images=no` skips the retrieval and checking of the images the list refers to ([Image checks](README.md#image-checks)). Without it, every logo is retrieved and checked (`images=yes`), and `images=scaled` also asks the server to scale each one.
- `/validate_sl` (without `_json`) gives the same results as an HTML page, as the /check form does.

### Which codes, for each document: `results=tree`

```sh
curl -G "<server>/validate_sl_json" \
     --data-urlencode "url=https://servicelist.example.tv/service-list" \
     --data-urlencode "images=no" --data-urlencode "results=tree"
```

```json
{
	"fatals": 0, "errors": 5, "warnings": 41, "informationals": 2, "suppressed": 0,
	"timing": { "...": "..." },
	"document": {
		"severity": "error",
		"counts": { "fatals": 0, "errors": 5, "warnings": 41, "informationals": 2, "suppressed": 0 },
		"codes": {
			"errors": { "SL005:6": 5 },
			"warnings": { "SI112-53a": 40, "SL283-1": 1 },
			"informationals": { "SL283-2": 1, "SL283-3": 1 }
		}
	}
}
```

- `results=summary` (the default) gives the counts, `results=tree` adds a `document` node with the codes, for each traversed document too, and `results=all` gives every finding with its message ([Service list validation endpoints](README.md#service-list-validation-endpoints)).
- With traversal, `nested=problems` keeps only the documents with fatals, errors or warnings, and `depth=<n>` only the documents up to `n` levels down.
- `SL005:6` is an XSD error: this list is A177r6, and uses what only the German market's schema allows. See the next example.

### For a market: `market=DE`

```sh
curl -G "<server>/validate_sl_json" \
     --data-urlencode "url=https://servicelist.example.tv/service-list" \
     --data-urlencode "market=DE" --data-urlencode "images=no"
```

```json
{
	"fatals": 0, "errors": 266, "warnings": 41, "informationals": 2, "suppressed": 0,
	"timing": { "durationMs": 1950, "requests": 2, "hosts": [{ "host": "servicelist.example.tv", "requests": 2, "...": "..." }], "...": "..." },
	"market": { "id": "DE", "name": "Germany" }
}
```

- The German market validates against its `-(DE)` schema for A177r6, so the `SL005:6` errors are gone. It adds the rules of the DTVP profile (`MKT…`): for example a service logo, an out-of-service banner, a `DisplayName` and an `LCNRange` ([Markets](README.md#markets)).
- The 2 requests to the list's own server are the requests for the list in the image variants `DE` requires, `16x9_colour_light` and `16x9_colour_dark` (`MKT014`).
- An undefined market, or one that the deployment does not offer, is answered with `400` (see [Errors](#errors-a-client-will-meet)).

### For no market: `market=none`

```sh
curl -X POST -H "Content-Type: application/xml" --data-binary @SAT-IPr6.xml "<server>/validate_sl_json?market=none&images=no"
```

```json
{
	"fatals": 0, "errors": 0, "warnings": 0, "informationals": 0, "suppressed": 0,
	"timing": { "durationMs": 66, "requests": 0, "hosts": [], "...": "..." }
}
```

- The document is validated against A177 itself, so the results have no `market`.
- Without `market`, or with an empty one, the request is for the default market of the deployment (`markets.default`, [Configuration files](README.md#configuration-files)). It is none unless the deployment sets one, but with `"DE"` the same request without `market=none` has 7 errors, from the rules of the German market, and `"market": { "id": "DE", "name": "Germany" }`.
- `none`, like the id of a market, can be in any case.

### As a client of another A177 revision: `ua_revision=r6`

```sh
curl -G "<server>/validate_sl_json" --data-urlencode "url=https://servicelist.example.tv/SAT-IPr6.xml" \
     --data-urlencode "ua_revision=r6" --data-urlencode "images=no"
```

```json
{
	"fatals": 0, "errors": 0, "warnings": 0, "informationals": 0, "suppressed": 0,
	"timing": { "durationMs": 62, "...": "..." },
	"userAgent": { "revision": "r6", "value": "DVB-I/A177r6 (; PaulHiggs; DVB-I-Validator; 1.13.46; x64 Linux; DVB-I Tools;) Node.js/26" }
}
```

- Every request of the validation has this User-Agent ([User-Agent](README.md#user-agent)), so a server that adapts its response to the A177 revision gives the one for A177r6. Without `ua_revision` it is the market's, the configuration's or the latest.
- `userAgent` is in the results of every validation that made a request. The other examples leave it out.
- `ua_revision=none` does not identify a DVB-I client: `"userAgent": { "revision": "none", "value": "DVB-I validator Node.js/26" }`.
- A revision that the market does not permit is answered with `400` (see [Errors](#errors-a-client-will-meet)).

### With traversal: `traverse=true`

```sh
curl -G "<server>/validate_sl_json" \
     --data-urlencode "url=https://servicelist.example.tv/service-list" \
     --data-urlencode "images=no" --data-urlencode "traverse=true" --data-urlencode "max_traversal=30"
```

```json
{
	"fatals": 0, "errors": 5, "warnings": 42, "informationals": 2, "suppressed": 0,
	"traversed": {
		"documents": 30, "skipped": 6165, "repeats": 229,
		"withFatals": 0, "withErrors": 0, "withWarnings": 1,
		"totals": { "fatals": 0, "errors": 0, "warnings": 8, "informationals": 29, "suppressed": 0 },
		"traversal": { "TRAV003": 6165 }
	},
	"timing": { "durationMs": 10317, "...": "..." }
}
```

- The content guide documents the list refers to (now/next, the schedule windows, programme information, box sets) are validated too, up to `max_traversal` documents (default 100, or `unlimited`) and `max_depth` levels ([Traversal from the validation endpoints](README.md#traversal-from-the-validation-endpoints)).
- `skipped` (`TRAV003`) are the documents not requested because the limit was reached. A full traversal of this list (`max_traversal=unlimited`) requests over 40,000 documents and takes about 20 minutes.
- Traversal needs a server started with `--allow_traversal`. Otherwise the response has `TRAV004`, "traversal was requested, but is not allowed on this server".
- `aits=true` also validates the XML AITs the documents refer to ([XML AIT validation endpoints](README.md#xml-ait-validation-endpoints)).

### A service list, by POST

```sh
curl -X POST -H "Content-Type: application/xml" \
     --data-binary @testsuite/test-002/SAT-IPr8.xml \
     "<server>/validate_sl_json"
```

```json
{
	"fatals": 0, "errors": 0, "warnings": 0, "informationals": 0, "suppressed": 0,
	"timing": { "durationMs": 49, "...": "..." }
}
```

### By POST, with the URL it was requested with

```sh
curl -X POST -H "Content-Type: application/xml" \
     --data-binary @testsuite/test-002/SAT-IPr6.xml \
     "<server>/validate_sl_json?url=https%3A%2F%2Fservicelist.example.tv%2Fsl.xml%3Fimage_variant%3D16x9_colour_dark&market=DE"
```

```json
{
	"fatals": 0, "errors": 7, "warnings": 0, "informationals": 0, "suppressed": 0,
	"timing": { "...": "..." },
	"market": { "id": "DE", "name": "Germany" },
	"imageVariant": "16x9_colour_dark"
}
```

- `url=` is `https://servicelist.example.tv/sl.xml?image_variant=16x9_colour_dark`, encoded. It is not retrieved: the document is the body.
- Its `image_variant` is the variant of the validation, and the images are checked against it (with `images=yes`).
- `market=DE` needs a list of A177r6 or later, such as `SAT-IPr6.xml`. The 7 errors are the German market's rules for each service.

## Content guides: `/validate_cg`

Every content guide request needs its `type`, as the rules differ for each and it cannot be relied on from the URL ([Content guide validation endpoints](README.md#content-guide-validation-endpoints)). The examples use the endpoints of a content guide server, `cg.example.tv`, that a service list refers to.

With a URL, a `type` that clearly contradicts it is a warning, `REQ002`: for example `type=NowNext` with a URL that has `start` and `end` but no `now_next` gives "the request type "NowNext" does not match the URL that the document was requested with (…): it has start and end, which is a timestamp (Time) request" ([GET and POST](README.md#get-and-post)).

With a URL, the response is also compared with the parameters of the request (issue #173): for example, a schedule for a service other than the `sid` is `REQ003`, an event outside `start` and `end` is `REQ004`, and a programme other than the `pid` is `REQ006`. These are errors, and are checked for the documents the validator traverses into too ([GET and POST](README.md#get-and-post)).

| `type` | The request (`url=`) | Result |
|---|---|---|
| `NowNext` | `https://cg.example.tv/contentguide/schedule/?sid=tag:example.tv,2026:channel1&now_next=true` | 3 warnings (`AV051-53a`) |
| `Time` | `…/schedule/?sid=tag:example.tv,2026:channel1&start=1795996800&end=1796018400` (a 6 hour window, in seconds since 1970) | 12 warnings |
| `Window` | `…/schedule/?sid=tag:example.tv,2026:channel1&now_next=window` | no findings |
| `ProgInfo` | `https://cg.example.tv/contentguide/program/?pid=<programme CRID>` | 1 warning |
| `MoreEpisodes` | `https://cg.example.tv/contentguide/more/?pid=<programme CRID>` | 28 errors |
| `bsCategories` | `https://cg.example.tv/contentguide/groups/channel1/categories` | no findings |
| `bsLists` | `…/groups/channel1/?groupId=crid://dvb.org/metadata/collections/boxsets/categories/1` | no findings |
| `bsContents` | `…/groups/channel1/contents?groupId=crid://dvb.org/metadata/collections/boxsets/lists/24/` | 27 errors (`PLT022`) |

For example:

```sh
curl -G "<server>/validate_cg_json" \
     --data-urlencode "type=NowNext" \
     --data-urlencode "url=https://cg.example.tv/contentguide/schedule/?sid=tag:example.tv,2026:channel1&now_next=true" \
     --data-urlencode "images=no"
```

```json
{ "fatals": 0, "errors": 0, "warnings": 3, "informationals": 0, "suppressed": 0, "timing": { "durationMs": 17, "...": "..." } }
```

- A programme CRID for `ProgInfo` and `MoreEpisodes` can be taken from the `programId` of a `ProgramInformation` in the now/next response.
- A content guide document validated on its own does not traverse: the endpoints its references are built from come from the service list that refers to it.

### Box Set Contents and its `format`

The URL of a Box Set Contents request is requested with `format=paginated` when it has no `format`, as that is the default whose rules are checked ([The format of a Box Set Contents request](README.md#the-format-of-a-box-set-contents-request)). The grouped example of A177 (`testsuite/test-011/0001r8 bsContents.xml`, with series groups), sent by POST for each format:

```sh
# the default, paginated: only one GroupInformation is allowed
curl -X POST -H "Content-Type: application/xml" --data-binary "@testsuite/test-011/0001r8 bsContents.xml" \
     "<server>/validate_cg_json?type=bsContents&images=no&results=tree&url=https%3A%2F%2Fcg.example.tv%2Fgroups%2Fcontents%3FgroupId%3Dcrid%3A%2F%2Fmdata.co.uk%2Fcollections%2Fboxsets%2Fstewart_lee"
```

```json
{ "errors": 2, "...": "...", "document": { "codes": { "errors": { "GIC113": 2 } } } }
```

```sh
# format=grouped: series groups are allowed
curl -X POST -H "Content-Type: application/xml" --data-binary "@testsuite/test-011/0001r8 bsContents.xml" \
     "<server>/validate_cg_json?type=bsContents&images=no&url=https%3A%2F%2Fcg.example.tv%2Fgroups%2Fcontents%3FgroupId%3Dcrid%3A%2F%2Fmdata.co.uk%2Fcollections%2Fboxsets%2Fstewart_lee%26format%3Dgrouped"
```

```json
{ "fatals": 0, "errors": 0, "warnings": 0, "informationals": 0, "suppressed": 0, "...": "..." }
```

- `GIC113` is once for each `GroupInformation` after the first.
- An invalid `format` is answered with `400`: `"the format \"bogus\" of the URL is not \"paginated\" or \"grouped\" (A177 clause 6.8.4.2)"`.
- Without `url=`, the format is not known, so `GIC113` is not checked.

### The size of a page and `page_size`

A page of a paginated response (More Episodes, Box Set Categories, Box Set Lists, Box Set Contents) has at most 30 results (`VP031`, [The size of a page](README.md#the-size-of-a-page)), unless its request has `page_size=all` or a larger number. The Box Set Contents pages of the content guide server used here have at most 30 programmes, with a `next` link on a full page.

```sh
# 31 programmes, without url=: VP031
curl -X POST -H "Content-Type: application/xml" --data-binary "@testsuite/test-011/0048r8 bsContents page of 31 programmes.xml" \
     "<server>/validate_cg_json?type=bsContents&images=no"
# the same page, requested with page_size=all: no VP031
curl -X POST -H "Content-Type: application/xml" --data-binary "@testsuite/test-011/0048r8 bsContents page of 31 programmes.xml" \
     "<server>/validate_cg_json?type=bsContents&images=no&url=https%3A%2F%2Fcg.example.tv%2Fgroups%2Fcontents%3FgroupId%3Dg1%26page_size%3Dall"
```

Without `url=`, the results say which checks were not made (issue #271):

```json
{
	"fatals": 0, "errors": 1, "warnings": 0, "informationals": 0, "suppressed": 0, "...": "...",
	"checksNotMade": ["the page_size of the request: the limit of 30 results is applied (VP031)", "the box set and the type of the request (REQ007, REQ009)"]
}
```

## Service list registry responses: `/validate_slr`

```sh
curl -G "<server>/validate_slr_json" \
     --data-urlencode "url=https://registry.example.tv/query?TargetCountry=DEU" \
     --data-urlencode "images=no" --data-urlencode "results=tree"
```

```json
{
	"fatals": 0, "errors": 1, "warnings": 1, "informationals": 0, "suppressed": 0,
	"document": { "codes": { "errors": { "SR005:6": 1 }, "warnings": { "SR082-34": 1 } } }
}
```

- This is the response of a national service list registry, to a query for the lists of Germany. With `market=DE`, its `-(DE)` schema is used instead.
- With `traverse=true`, the service list of each offering is validated too.
- The response is checked against the query in its URL (issue #173). The same registry, asked for `ProviderName=ARD`, answers with the offering of another provider: `REQ010` "the provider "…" is not one of those requested (ProviderName=ARD)". Asked with an undefined parameter (`Colour=red`), it answers with `200`, where A177 needs `400`: `REQ012` (a warning) "the query does not meet clause 5.1.3.2: invalid argument - Colour, so a Service List Registry should answer it with 400 (Bad Request)".
- By POST, the response is the body. `url=` is then the registry query it answered, e.g. `https://registry.example.tv/query?TargetCountry=DEU`:

  ```sh
  curl -X POST -H "Content-Type: application/xml" --data-binary "@testsuite/test-005/0001r8 - Simple Signature.xml" \
       "<server>/validate_slr_json?images=no"
  ```

  (The offerings of this test document have a signature policy, so the server of its service list is checked against it: the 1 error is that the server could not be reached.) Without `url=`, its offerings are not compared with a query, and the results say so: `"checksNotMade": ["the offerings against the query of the request (REQ010)"]`.

## Playlists: `/validate_pl`

```sh
curl -X POST -H "Content-Type: application/xml" --data-binary "@testsuite/test-007/0001r6 simple Playlist.xml" \
     "<server>/validate_pl_json"
```

```json
{ "fatals": 0, "errors": 0, "warnings": 0, "informationals": 0, "suppressed": 0, "...": "..." }
```

By GET, `url=` is the URL of the playlist, and its `Content-Type` is checked (`RSP004`). A playlist has no `image_variant`: its URL is requested as it is, and no rule depends on the request, so a POST needs no `url=`. This is the playlist that a service of the national test service list refers to:

```sh
curl -G "<server>/validate_pl_json" --data-urlencode "results=tree"      --data-urlencode "url=https://cg.example.tv/static/playlist.xml"
```

```json
{
	"fatals": 0, "errors": 2, "warnings": 0, "informationals": 0, "suppressed": 0,
	"document": { "codes": { "errors": { "PL005:3": 1, "PL005:a": 1 } } }
}
```

- `PL005:3`: the playlist is in the A177r3 namespace (`urn:dvb:metadata:servicediscovery:2022`), whose schema does not allow its `Playlist@version` attribute ("The attribute 'version' is not allowed").
- `PL005:a`: that schema is out of date: the playlist should use the namespace of a current revision.
- It is served as `application/xml`, the playlist type before A177r8, so there is no `RSP004`.
- A service list validated with `traverse=true` also validates the playlists of its DASH service instances (those whose `UriBasedLocation@contentType` is `application/vnd.dvb.dash-playlist+xml`, or `application/xml` before A177r8), each as a traversed document, linked from the results to its own `/validate_pl` validation ([Playlist validation endpoints](README.md#playlist-validation-endpoints), issue #174). This is how the playlist above is reached from the service list.

## XML AITs: `/validate_ait`

Every XML AIT request needs its `role`, as the rules of A177 differ for each ([XML AIT validation endpoints](README.md#xml-ait-validation-endpoints)):
- `linked`: the AIT of a linked application of a service or service list
- `deeplink`: a content deep link (`OnDemandProgram/ProgramURL`, or a restart)
- `template`: a Template XML AIT

| `role` | The AIT (`url=`) | Result (`results=tree`) |
|---|---|---|
| `deeplink` | `https://cg.example.tv/contentguide/aitx.php?id=1&crid=crid://example.tv/programme/1234` | errors `AIT005:2009` ×4, `AIT015` ×2; warnings `AIT006a`, `AIT014` |
| `template` | `https://cg.example.tv/contentguide/aitx.php?id=1&template` | the same |
| `linked` | `https://apps.example.tv/linked/app.aitx` | errors `AIT005:2009` ×2; warning `AIT006a` |

```sh
curl -G "<server>/validate_ait_json" --data-urlencode "role=deeplink" --data-urlencode "results=tree" \
     --data-urlencode "url=https://cg.example.tv/contentguide/aitx.php?id=1&crid=crid://example.tv/programme/1234"
```

- `AIT015`: this deep-link AIT has three applications with different `appId`s (2, 200 and 3), but A177r8 clause 5.2.4.3 needs them all to be the same.
- `AIT006a`: the AIT uses the 2009 namespace, which `urn:dvb:mhp:2026` replaces (the German market suppresses it).
- Its `Content-Type` is checked (`AIT020`, a warning when it is not `application/vnd.dvb.ait+xml`), and for a template its caching headers (`AIT021`), as when a document refers to it (`aits=true`). A POSTed AIT has no response, so neither is checked ([The response of a document](README.md#the-response-of-a-document), issue #172).

## Images: `/validate_image`

One image, given by its URL, is validated as a logo or promotional image of a document is ([Image validation endpoints](README.md#image-validation-endpoints), issue #203). It is only a `GET`. Percent-encode the URL of the image, as it may have a query of its own:

```sh
curl -G "<server>/validate_image_json" --data-urlencode "url=https://images.example.tv/logo.png"      -d contentType=image/png -d images=scaled-colour -d market=DE -d kind=serviceLogo -d results=tree
```

```json
{ "fatals": 0, "errors": 2, "warnings": 0, "informationals": 0, "suppressed": 0,
  "market": { "id": "DE", "name": "Germany" },
  "images": [ {
    "url": "https://images.example.tv/logo.png",
    "response": { "status": 200, "contentType": "image/png", "finalUrl": "https://images.example.tv/logo.png", "cacheControl": "max-age=300", "elapsedMs": 202 },
    "image": { "format": "png", "width": 288, "height": 288, "bitsPerComponent": 8, "transparency": true, "size": 26259, "aspectRatio": 1, "shape": "1:1" },
    "pixels": { "readable": true, "transparentShare": 0.326, "whiteShare": 0, "luminance": 0.301, "contrastWithBlack": 7.012, "contrastWithWhite": 2.995 },
    "scaled": { "requestedWidth": 144, "url": "https://images.example.tv/logo.png?w=144", "response": { "status": 200, … }, "image": { "format": "png", "width": 288, "height": 288, … } }
  } ],
  "document": { "type": "Image", "severity": "error", "codes": { "errors": { "IMG020": 1, "IMG010": 1 } }, … } }
```

- `IMG020`: the German market requires a service logo to be 320 pixels wide. Without `kind`, the size is not checked (`IMG022`).
- `IMG010`: the server does not scale the image: with `?w=144` it still returns 288 pixels.
- `pixels` is there with the colour checks, and `scaled` with the scaling check.

To validate an image that is requested at a width, give its URL with the `w`, which the image returned must have:

```sh
curl -G "<server>/validate_image_json" --data-urlencode "url=https://images.example.tv/logo.png?w=160"
```

The JSON results of the other endpoints have the same `images`, with an entry for each image that the documents refer to. For their HTML results, add `image_details=true`.

## The form: `/check`

`/check` is the form in a browser. A client can also post it.

### With a URL

```sh
curl -X POST "<server>/check" \
     --data-urlencode "testtype=cg" --data-urlencode "requestType=bsCategories" \
     --data-urlencode "doclocation=url" --data-urlencode "XMLurl=https://cg.example.tv/contentguide/groups/channel1/categories" \
     --data-urlencode "images=no"
```

`200`, `text/html`: the form, with the results below it.

- **`testtype`:** `sl`, `cg`, `pl`, `slr`, `ait` or `image`.
- **`requestType`:** the content guide type, as `type` above.
- **`aitRole`:** the role of an XML AIT.
- **`imageKind`**, **`imageVariant`** and **`contentType`:** for an image, as `kind`, `image_variant` and `contentType` of [`/validate_image`](#images-validate_image). An image can also be uploaded (`doclocation=file`, with `XMLfile`), which `/validate_image` does not offer.
- **The other fields** are the options: `market`, `uaRevision` (`r0` to `r8`, or `none`), `traverse=on`, `maxTraversal`, `maxDepth`, `aits=on`, `images`, `imageDetails=on`, `signatureChecks` (`both`, `connection`, `signature`, `none`).

### With a file

A file is uploaded as `multipart/form-data`. **Requested from** (`requestedFrom`) is the URL the file was requested with, if it is the response to a request. It is not retrieved, as for `url=` of a POST:

```sh
curl "<server>/check" \
     -F testtype=sl -F doclocation=file -F images=no \
     -F "requestedFrom=https://servicelist.example.tv/sl.xml?image_variant=16x9_colour_dark" \
     -F "XMLfile=@testsuite/test-002/SAT-IPr8.xml;type=application/xml"
```

The results say "with image variant 16x9_colour_dark".

### The live view: `Accept: application/x-ndjson`

With traversal, a client can follow the validation as it goes ([Use](README.md#use)):

```sh
curl -X POST -H "Accept: application/x-ndjson" "<server>/check" \
     --data-urlencode "testtype=sl" --data-urlencode "doclocation=url" \
     --data-urlencode "XMLurl=https://servicelist.example.tv/service-list" \
     --data-urlencode "images=no" --data-urlencode "traverse=on" --data-urlencode "maxTraversal=5"
```

One JSON object per line:
- `{"event":"root","html":"…"}`: the results of the list itself, once its own rules are checked
  - with `--data-urlencode "market=DE"`, it also has `"market":{"id":"DE","name":"Germany"}`, which the form shows in the heading of the progress view (issue #119)
- `{"event":"progress",…}`: the traversed documents, as they are validated (3 in this run)
- `{"event":"results"}`, followed by the HTML of the final results

## The registry: `/query`

The validator's own service list registry (A177r8 clause 5.1.3.2), pruned from `registries/slepr-main.xml`:

```sh
curl "<server>/query?TargetCountry=DEU&regulatorListFlag=true"
```

`200`, `application/xml`: a `ServiceListEntryPoints` document with the matching offerings.

- **The parameters:** `TargetCountry`, `regulatorListFlag`, `Delivery`, `Language`, `Genre`, `ProviderName`, `inlineImages` and `image_variant` (one of table 8, which gives the same response).
- **An invalid value** is answered with `400`, `text/plain`: `[invalid TargetCountry [XXX]]`.
- **The matching** is the one `/validate_slr` checks a response with (`REQ010`): several values of a parameter are alternatives, an offering with no value for a parameter matches it, and `TargetCountry` and `Language` are compared without regard to case.
- **`/query?queryCapabilities`** lists the extensions the registry supports.
- **The response depends on the A177 revision** in the client's `User-Agent` (e.g. `DVB-I/A177r8 (; Vendor; Model; 1.0; 1.0; TV;)`, with or without the spaces, and other products may follow), and has `Vary: User-Agent`.

## `/markets`, `/reload`, `/stats`, `/langs`, `/healthz` and `/robots.txt`

| Endpoint | Returns |
|---|---|
| `GET /healthz` | `200`, `text/plain` `ok` (or `stopping` while the server shuts down): for a load balancer or a container's health check |
| `GET /robots.txt` | `200`, `text/plain`: asks crawlers not to request the endpoints, only `/markets` |
| `GET /stats` | `200`, an HTML page of the server's counts, the versions of its packages and of the npm packages they use, and its running configuration (without the values that are not to be published) |
| `GET /langs` | `200`, an HTML page of the languages the validator knows |
| `GET /markets` | `200`, an HTML page that describes each market: what it is, its references and considerations, and what it changes from A177 ([The /markets page](README.md#the-markets-page)). `/markets#DE` is the German market |
| `GET /markets?format=json` | `200`, the same as JSON: an array of `{ id, name, default, description, references, notes, findings, permitted, revisions }`, where each of `revisions` has the `parameters`, `schemas`, `images`, `severity` and `rules` that differ from A177 for a range of A177 revisions |
| `GET /reload` | reads the master registry again, after `registries/slepr-main.xml` is changed, and answers `200` once it has been read (or could not be) |

## Errors a client will meet

| Status | When | Body (JSON endpoints) |
|---|---|---|
| `200` with `parseErr` | the document could not be retrieved: a timeout, a network failure, or an error status from its server | `"parseErr": ["timeout after 3000ms retrieving …"]`, `["fetch failed"]`, `["error (404:Not Found) handling …"]` |
| `400` | a market that the deployment does not offer (`markets.allowed`) | `"parseErr": ["the market \"DE\" is not offered by this validator: the markets are \"IT\", or \"none\" for no market"]` |
| `400` | an undefined market | `"parseErr": ["the market \"XX\" is not defined: the markets are \"DE\", \"IT\", or \"none\" for no market"]` |
| `400` | a `ua_revision` that the market does not permit, or that is not a revision of A177 | `"parseErr": ["the revision r4 is not permitted by the market DE: the permitted revisions are r6, r7, r8"]` |
| `400` | an `image_variant` in `url=` that is not one of table 8 | `"parseErr": ["the image_variant \"grey\" of the URL is not one of the image variants of A177 (clause 5.2.8.2.1, table 8): …"]` |
| `400` | a Box Set Contents `format` that is not `paginated` or `grouped` | `"parseErr": ["the format \"bogus\" of the URL is not \"paginated\" or \"grouped\" (A177 clause 6.8.4.2)"]` |
| `400` | the `url=` of a POST that is not an http(s) URL | `"parseErr": ["the url \"servicelist.xml\" of a POST must be the http(s) URL the document was requested with"]` |
| `400` | an invalid `max_traversal` or `max_depth` | `parseErr` |
| `400` | a parameter of `/validate_image` that is not valid, repeated or unknown | `"parseErr": ["\"w\" is not a parameter of this endpoint. If it is part of the URL of the image, percent-encode the url parameter (\"&\" is \"%26\")"]` |
| `405` | a method other than `GET` or `POST` to a `/validate_*` endpoint, or other than `GET` to `/validate_image` | `text/plain`, with `Allow: GET, POST` (or `Allow: GET`) |
| `413` | a POSTed document (or an uploaded file) larger than 10 MB | |

A document that is refused is not retrieved.
