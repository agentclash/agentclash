# Retained public build inputs

These unmodified upstream packages let the build use the same bytes after a mirror removes them. The downloader checks the locked SHA256 before use. The locks in `deploy/aws/platform/inputs.lock.json` and `deploy/aws/platform/pdf-runtime.lock.json` record the source URLs and versions. Each archive includes its package metadata and license declarations.

When a lock changes, remove the retained file and its list entry if neither lock uses its SHA256. The retained input test checks that each file matches its SHA256, a lock entry, and this list.

- v3.22/libcrypto3 3.5.9-r1 (`a71631c50c4df10c00d6f6c7ead0066e33ac1a90afb65dc4c9de794a0de8ad79`); license = Apache-2.0.
- v3.22/libssl3 3.5.9-r1 (`a458e169610c9c1bb15d53b10e6c229a8e5ea16447f80cbcf20ea6ce7e97399f`); license = Apache-2.0.
- v3.23/c-ares 1.34.8-r0 (`7a570d080d05e60b1256ea73586924bf9a25f468c57aae10d1cdfe7fcc3f93a2`); license = MIT.
- v3.24/ca-certificates 20260909-r0 (`d33f9058111586cea83cb3cca78d24efb36a45e6466fd0228f66e791f1cb79ed`); license = MPL-2.0 AND MIT.
- v3.24/ca-certificates-bundle 20260909-r0 (`a35f8cf2366d90294d0bb089af565fd17f3fa03721e61bcc7f02ed3d8334e7ea`); license = MPL-2.0 AND MIT.
- v3.24/libffi 3.5.2-r1 (`6da1a19313a40c56cac756fb11e2c4d5267831e1c22fc8323f24c943c94da6e0`); license = MIT.
- v3.24/pyc 3.14.10-r1 (`8b1678559e6c29db978a923b611cd21a8bfda26d4814edefbb2d62a903bf7df8`); license = PSF-2.0.
- v3.24/python3 3.14.10-r1 (`32ae9c446a79f965f942ae704c5121fa4744c5fee76ec86955fe0fc9a6e6c412`); license = PSF-2.0.
- v3.24/python3-pyc 3.14.10-r1 (`bc63349707d5658ee2d852e415846246b8d71ece5007120b1d2aee85b4a2ad0a`); license = PSF-2.0.
- v3.24/python3-pycache-pyc0 3.14.10-r1 (`19a814d76898adbf90ec0f33ff1fd85fb8454be8615f4993fba0b69b7b978926`); license = PSF-2.0.
- v3.24/tzdata 2026d-r0 (`e13f0f891c5e231bfb89727556bc05e9a44fce6389c6c1505f2772369da5a262`); license = Public-Domain.

## Notices and corresponding source

These are unmodified upstream packages; they are not governed by AgentClash's license. The original package metadata and signatures remain inside the archives. Upstream notices are retained in `notices/`, included in the packages, or linked below.

- OpenSSL (libcrypto3 and libssl3): [corresponding source](https://github.com/openssl/openssl/tree/openssl-3.5.9), [license and notices](https://github.com/openssl/openssl/blob/openssl-3.5.9/LICENSE.txt), [Alpine build source](https://gitlab.alpinelinux.org/alpine/aports/-/tree/3.22-stable/main/openssl).
- c-ares: [source and notices](https://github.com/c-ares/c-ares/tree/v1.34.8), [Alpine build source](https://github.com/alpinelinux/aports/tree/5d4c6f7c12416f51673a8364ae60a3046345f11f/main/c-ares).
- CA certificates and bundle: [corresponding source](https://gitlab.alpinelinux.org/alpine/ca-certificates/-/archive/20260909/ca-certificates-20260909.tar.bz2), [Alpine build source](https://github.com/alpinelinux/aports/tree/eb7078df3a16d666e8f7723f94bb92e00d4b9236/main/ca-certificates). Mozilla certificate source is governed by the [Mozilla Public License 2.0](https://www.mozilla.org/en-US/MPL/2.0/); package utilities retain their upstream notices.
- libffi: [corresponding source and license](https://github.com/libffi/libffi/tree/v3.5.2), [Alpine build source](https://gitlab.alpinelinux.org/alpine/aports/-/tree/3.24-stable/main/libffi).
- Python (pyc and python3 packages): [corresponding source and license](https://github.com/python/cpython/tree/v3.14.10), [Alpine build source](https://gitlab.alpinelinux.org/alpine/aports/-/tree/3.24-stable/main/python3). The python3 package includes `usr/lib/python3.14/LICENSE.txt`.
- tzdata: [corresponding public-domain source](https://data.iana.org/time-zones/releases/tzdata2026d.tar.gz), [Alpine build source](https://github.com/alpinelinux/aports/tree/a19caf9fe771707618d4d9e4fa2dd9db8155b461/main/tzdata).
