# Mission Extension Vehicle 1

[Download OBJ and materials](../../obj/exports/mev-1.zip) · [Runtime GLB](../../obj/geo/mev.glb) · [Matched views](MODEL_VALIDATION.md#mev-1)

![MEV showing its service deck, optical benches, solar wings and paired booms](views/after/mev-deployed.jpg)

**NORAD 44625** · SpaceLogistics / Northrop Grumman · GEOStar-3 family

The [ILS MEV-1 mission overview, October 2019, page 1](https://www.ilslaunch.com/wp-content/uploads/2019/04/E5WB-MEV1_MO.pdf#page=1) and the [SpaceLogistics flight illustration](https://cdn.northropgrumman.com/-/media/wp-content/uploads/Mission-Extension-Vehicle-MEV-fact-sheet.pdf?v=1.0.0) show long, slender booms, a prominent aft ring, narrow yokes and blue panel strings. The model gives the ring a recessed centre. The previous protruding central bell was poorly supported by these views.

## Sensor and docking face

[MEV-1 integration photography credited to Northrop Grumman](https://www.collectspace.com/review/northropgrumman_mev1_intelsat901c-lg.jpg) shows two rectangular benches with paired square housings on either side of a bright ring. The reference view below puts the solar axle vertically to match that photograph. The integration photograph shows protective covers and folded panels. The model shows uncovered apertures and deployed panels.

| Flight deck from a similar direction | Deployed detail |
| --- | --- |
| ![Bench and collar alignment](views/after/mev-reference.jpg) | ![Probe, camera housings and tripod](views/after/mev-probe.jpg) |

[Pyrak and Anderson, AMOS 2021](https://amostech.com/TechnicalPapers/2021/Poster/Pyrak.pdf) describe the visible cameras on pages 2–3, show the docking view in Fig. 9 on page 7, describe the infrared channels on page 7 and identify a single scanning lidar on page 11. These observations support a common sensor inventory across the two flights. [MEV-2 and Intelsat 10-02](INTELSAT_10_02_MEV_2.md) now have separate meshes and a docked assembly. The MEV-2 model uses the common bus with additional detail on the camera housings, booms and aft deck.

## Component register

Positions follow the [generator](../../tools/mev.py) in metres. X runs along the solar drives. +Z points at a client. The bus centre is the origin. The assignments to individual windows are illustrative. Covered apertures do not establish the spectral band of an optical instrument.

| Component | Model geometry and finish | Evidence and confidence |
| --- | --- | --- |
| Envelope | Width 2.5 m, reference length 5 m, span 25 m | [GCAT catalog](https://planet4589.org/space/gcat/tsv/cat/satcat.tsv), length and span estimated. The nominal length is not the tip-to-tip extent with booms and probe deployed. |
| Contact assembly | Three paired braces and white pads on a 0.715 m radius, contact plane at Z = 2.26 m | Tripod and central mechanism, high confidence from photograph. Pad spacing, angles and bearing faces estimated. |
| Capture assembly | Central probe with corrugated base, dark ferrule, collar and face fasteners | Integration view and AMOS Fig. 9. Overall arrangement high, extension and finishes illustrative. |
| Visible instruments | Four outer baffles near X = 0.983 and two smaller, diagonally opposed docking objectives | Six visible cameras confirmed by AMOS. Housing assignments illustrative. |
| Infrared instruments | Four recessed optical faces on two benches at Y = ±0.968 | Four cameras confirmed. Paired housings high, spectral assignment illustrative. |
| Lidar | One window near (0.99, 0, 1.875) | Single unit confirmed. Position and window outline estimated. |
| Small mast terminal | 0.215 × 0.091 × 0.223 m at (0.08, 3.38, 0.18). Mast begins at (0.07, 1.26, 0.65). Pale face toward +Y on a dark block. | Side mast in ILS and manufacturer art. Antenna function, pointing and dimensions illustrative. No verified antenna inventory was found. |
| Thruster hardware | Two aft booms with paired dark exits, pivots, joints and insulated heads | Long-boom arrangement high from both deployed views. Details estimated. |
| Thermal control | Black front insulation, silver side blankets, framed panels with narrow channels | Photograph and launch artwork. Coverage high, material properties and routing illustrative. |
| Arrays | Two five-panel wings with tapered yokes, amber edge rails, centre inserts and corner hold-downs | ILS deployed view, integration stack and AMOS Fig. 1. Panel layout high, cells and fasteners illustrative. |

## Flight configurations

The [project mission catalog](../../js/lifeExtensionCatalog.js) keeps dates separate from the geometry. Reference attachments use the adapter ring and the MEV contact plane in metres. A representative quarter turn separates the two solar axes. The central probe occupies the schematic client interface. The host outlines lack complete interior geometry, so these scenes cannot establish internal clearance or actual flight attitude.

| Flight and host | Check |
| --- | --- |
| MEV-1 with Intelsat 901 | Historical pairing for 2020–2025. [Northrop Grumman mission overview](https://www.northropgrumman.com/what-we-do/space/space-logistics-services) and AMOS Fig. 1. |
| MEV-1 with Optus D3 | Second mission. The [FCC notice](https://docs.fcc.gov/public/attachments/DOC-422465A1.pdf) documents the undocking request. The [subsequent report](https://www.exterrajsc.com/p/satellite-servicing-spacecraft-completes) supports independent display after separation. The project uses a reporting boundary where the exact separation time is unavailable. |
| MEV-2 with Intelsat 10-02 | Compatibility check against the second flight and AMOS imagery. |

The dedicated review renders assemble each recorded pair directly, including historical cases with no fresh orbit available. The application still checks the dated record and orbit agreement before presenting an active pair. ASTRA 3B has no attachment to an MEV in this reconstruction.

[Methods](MODELING_METHODOLOGY.md) · [Orbit data](ORBITAL_DATA_UPDATE.md)
