# Orbital data refresh · 20 December 2026

The December 20 check at 20:35 UTC used the December 19 publication on master (`b76f0ce`) as its starting point. The candidate reused four admitted CelesTrak GP responses from 17:14 UTC, checked SATCAT and rebuilt the dependent files. All 24 artifacts passed validation with revision `sha256:858f3e2c2d0367c1b90538cf0d18cd3ad67d742262a385e012d187ba18d6b3b5`.

| Dataset | December 19 | December 20 | Coverage |
| --- | ---: | ---: | --- |
| [GP/OMM](../../json/gp/GP.meta.json) | 19,639 | 19,637 | Active and three debris groups, including 1,205 six-digit identities |
| [Compatibility TLE](../../json/tle/TLE.meta.json) | 18,770 | 18,770 | 17,451 updated, 1,319 retained |
| [SATCAT](../../json/satcat.meta.json) | 71,673 | 71,692 | Metadata includes objects without orbital elements |
| [Tracked identities](../../json/tracked/TRACKED.meta.json) | 71,673 | 71,692 | 35,735 current and 35,957 historical |

GP reconciliation added one identity and removed three from the configured feeds. No GP or tracked rows were quarantined. Disappearance from a group does not establish decay. The TLE catalog is a partial compatibility series derived from GP and retained records. Its last direct fetch predates the current derivation. The tracked set includes 19,633 propagatable identities and 52,059 with metadata alone.

The launch timeline includes 28,663 records. The decay index includes 7,910 records in 7,743 name groups. Both preserve earlier confirmed events. The separate Launch Library 2 forecast retains its December 19 retrieval date. The docking archive now contains 52 samples, including derived TLE representations.

The model registry covers 27,713 payload identities. Yaogan-50 05 shares the existing family model. The new USA entries use a schematic reference. The source labels NORAD 101716 as a payload with a rocket-body name. It retains a schematic reference pending clarification.

Epochs can precede or follow retrieval. Missing or old elements can prevent valid propagation. Results are experimental and non-operational. See the [maintenance procedure](../engineering/DATA_MAINTENANCE.md) and [source scope](../governance/DATA_SOURCES.md).

## Previous snapshot · 13 December 2026

**Release data verified at the 20:09 UTC retrieval.** The accepted set contains 19,645 GP/OMM positions, 18,769 compatibility TLEs and 71,648 SATCAT identities. The inventory revision across 24 files is `sha256:98abc1b05fc16e274d5957145850d1be7f67104d675c8730c016adcdccac91fc`.

### Interpreting local updates

The figures below describe the release snapshot. Inspect `/api/data-update-status` for the serving revision and source coverage. Launch and decay provenance uses the exact bytes of `satcat.csv`, including line endings. A local maintenance candidate can correct a verified legacy newline conversion or rebuild derived products before provider checks. See [startup and recovery](../engineering/DATA_MAINTENANCE.md#startup-and-recovery).

### Change from Git revision d28b95d

The comparison uses unique NORAD IDs in the checked-in files. A changed row includes metadata changes. The updater's own counts use the more recent private cache as the starting point, so those counts differ.

| Dataset | Before | After | Added | Changed | Left feed | Quarantined | Latest element epoch (UTC) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| GP/OMM | 19,608 | 19,645 | 89 | 19,493 | 52 | 0 | Dec 15, 04:50:08 |
| Compatibility TLE | 18,754 | 18,769 | 15 | 18,440 | 0 | 0 | Dec 15, 04:50:08 |
| SATCAT | 71,478 | 71,648 | 170 | 22,720 | 0 | — | Identity data |
| Tracked objects | 71,478 | 71,648 | 170 | 27,472 | 0 | 0 | Linked GP revision |
| Launch events | 28,465 | 28,631 | 166 | 47 | 0 | — | Event dates |
| Launch-date lookup | 26,570 | 27,781 | 1,211 | 0 | 0 | — | Launch dates |

The decay index has 7,720 name groups containing 7,886 records. It retained prior confirmed history. The tracked manifest contains 35,724 current and 35,924 historical identities. There are 52,003 metadata-only rows. Disappearance from the configured GP groups is not evidence of decay.

The payload registry now covers 27,681 identities. The additional 167 payload assignments include 32 OneWeb records, one BeiDou IGSO and 134 schematic references where a flight model was uncertain. NORAD 68631 moved out of the payload registry after SATCAT classified it as a rocket body. Existing assigned spacecraft keep their platform when their orbital regime changes.

### Source and safeguards

- The [GP metadata](../../json/gp/GP.meta.json) records CelesTrak’s active, Fengyun-1C debris, Iridium 33 debris and Cosmos 2251 debris groups. Complete reconciliation refers to that configured scope. Other inactive objects and debris can have SATCAT information alone.
- The [TLE metadata](../../json/tle/TLE.meta.json) describes a partial compatibility series derived locally from the accepted GP and retained elements. Its older direct-fetch timestamp is distinct from the new derivation time. The 1,193 six-digit identities stay in GP. The project does not synthesize truncated identifiers.
- Staging used `tools/satellite_data_tools.py stage-update`. Before publication, eight older cached TLEs were superseded by newer elements already in Git, and an omitted record was preserved. The merged seed was processed through `derive_tle_from_gp`. SATCAT supplied the launch-date lookup. The result passed `validate_data_root` in isolation and after transfer. The matching private candidate was imported, validated and promoted. No provider directory, token, backup or private pointer is part of the release.
- The accepted inventory has no duplicate GP or TLE identities, no epoch regressions among common IDs, no invalid TLE lengths, line identifiers or checksums, and no rejected tracked records. [Maintenance procedure](../engineering/DATA_MAINTENANCE.md) and [data scope](../governance/DATA_SOURCES.md).
- The launch file grew from 10,505,327 to 10,565,608 bytes. The static budget allows 10,800,000 bytes and now enforces an average limit of 370 bytes per event. The accepted file averages 369.0 bytes.

### Propagation limits

Every element set produced an SGP4 position at its own epoch. A separate evaluation at **2026-12-13 20:09:17 UTC** returned no position for two GP rows and 189 TLE rows. Of those 189, 187 already have recorded SATCAT decay dates. The two common exceptions are STARLINK-2237 (48583) and STARLINK-31104 (58672). Neither has a confirmed SATCAT decay date in this snapshot. Neither should be plotted from the failed calculation.

At that time 58 GP and 337 TLE epochs were more than 14 days old. This age count is a review diagnostic. Operational freshness indicators use the application's own thresholds. The provider also supplied future epochs for XMM-Newton and CXO. The latest epoch is therefore later than the retrieval. No timestamps were rewritten to make a row appear fresher.

### Mission checks

| NORAD | Object | Element epoch (UTC) | Geocentric radius at check (km) |
| --- | --- | --- | ---: |
| 36581 | ASTRA 3B | Dec 13 10:42:07 | 42,168.2 |
| 44625 | MEV-1 | Dec 8 22:39:28 | 42,131.0 |
| 46113 | MEV-2 | Dec 13 09:03:56 | 42,163.8 |
| 26824 | Intelsat 901 | SATCAT only | — |
| 35756 | Optus D3 | Dec 13 07:01:27 | 42,159.9 |
| 28358 | Intelsat 10-02 | Dec 13 09:03:56 | 42,163.8 |

Both element formats propagated for the five objects with available positions. MEV-1's epoch is nearly five days earlier than retrieval. Intelsat 901 has no supported current element in either catalog. Its historical docking view uses the existing mission record. No position was inferred from its identity or from a former partner.

All results are experimental visualizations. The catalog cannot establish a physical attachment or a precise separation time.
