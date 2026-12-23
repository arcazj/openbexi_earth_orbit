# Release checklist

The [v2.7.5 local freeze review](V2_7_5_REVIEW.md) records checks, limitations and publication steps at the time of the freeze.

Version 2.7.5 uses the stable distribution channel. The [release](https://github.com/arcazj/openbexi_earth_orbit/releases/tag/v2.7.5) pairs the tagged source with static ZIP and TAR.GZ downloads, checksums and a [runtime inventory](../../release/evidence/openbexi-node-sbom-2.7.5.cdx.json). [Previous source](https://github.com/arcazj/openbexi_earth_orbit/tree/0d76df575de2805a7d28b0f392c64156253a3588)

1. Verify version/feature metadata, final license/contact, retained upstream notices and concise current docs. Keep frozen corpus bytes unchanged.
2. Review the changes since the previous public release for credentials, private agreements, internal prompts and unintended runtime data.
3. Run `npm run check`, the JavaScript, Python and browser suites, the dependency audit and release tests. Record failures, retries and profile or privilege skips.
4. When the release commit exists, run `npm run check:release-tree -- --tree HEAD --require-clean`. Build from that exact commit using the strict release builder, verify asset hashes and notices, and rehearse static rollback. Check the Windows, Linux and browser CI results for the same commit.
5. At publication, use the authorized source ref, verified commit and a new version tag. Include results and known limits with the release.
6. Read back master, tag, release, visibility and CI. Delete only branches whose work is merged or safely retained in a verified backup. Keep unmerged dependency PR branches.

Current limitations: software-rendered startup/frame targets fail; physical GPU/Safari/iOS, interactive Windows keyboard, full accessibility, independent scientific/security approval and comprehensive legacy asset provenance remain open. Passing release automation does not remove these limits.

Pages deployment follows a separate [manual workflow](PAGES_DEPLOYMENT.md). Scientific maturity is recorded in the version metadata.
