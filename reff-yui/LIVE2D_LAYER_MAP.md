# Yui Airi v2.3 — Live2D Layer Map

- Source (untouched): `yui airi v2.3.psd`
- Clean working file: `yui_airi_v2.3_live2d.psd`
- Canvas: 2396 × 4096, origin top-left, RGBA
- Node count: 163 → 115 (groups included); size 42 MB → 13.9 MB
- `L` / `R` below mean **viewer's** left / right (`L` = smaller x).

The source PSD's embedded composite was stale. The clean file's composite was re-rendered from the active layers, so opening it shows the front, clothed state.

## Draw order (top → bottom)

| Group | Parts | Notes |
|---|---|---|
| `00_Accessories` | `Bell_01`, `Bell_02` | Neck bell/choker; topmost so it sits over hair and neck ribbon. |
| `01_Hair_Front` | `Ear_L` / `Ear_R` (`Back`, `Inner`, `Front`), `Hair_Front_Side_L` (7), `Hair_Front_Side_R` (5), `Hair_Front_Long_L/C/R` | Bangs, side locks, ears. Draw above the face. |
| `02_Eyes` | `Eye_L` / `Eye_R` (`Brow`, `UpperLid`, `Side`, `LowerLid`, `Iris`, `Sclera`) | Per-eye stack; order was corrected so the iris is no longer hidden by the sclera. |
| `03_Mouth` | `Mouth_UpperLip`, `Mouth_LowerLip`, `Mouth_Teeth`, `Mouth_Tongue`, `Mouth_Base` | Lips above the mouth interior; the closed expression is the default. |
| `04_Face` | `Face_Nose`, `Face_Line`, `Face_Skin`, `Face_Back` | Skin above the back shadow; features above skin. |
| `05_Arms` | `Arm_L/R` (`Upper`, `Lower`, `Hand_L/R`) | Draw above the outfit so the hands read in front of the skirt. |
| `06_Outfit` | `Skirt_Back`, `Skirt_Front_Waist`, `Skirt_L`, `Skirt_R`, `Top_Ruffle`, `Corset` | White top + black corset + white skirt (the active outfit). |
| `07_Legs` | `Leg_L/R` (`Upper`, `Lower`) | Includes the boots/feet; below the skirt. |
| `08_Body` | `Body_Hip_Base`, `Body_Hip_Detail`, `Body_Chest_Base`, `Body_Chest_Detail` | Base skin required under the outfit (midriff/chest). Keep visible; do not expose in game. |
| `09_Hair_Back` | `Hair_Back_Tail`, `Hair_Back_Main` | Long back hair; bottom of the stack, behind body and clothes. |
| `zz_Hidden_Outfit_Black` | Hidden 13-part black outfit, underwear, ribbons | Alternate look. Hidden, not deleted. |
| `zz_Hidden_Eye_States` | Hidden blink/alternate eye layers | Reserved for blink or expression variants. Hidden. |

## Rigging plan

- Part deformers: `Root`, `Body`, `Head`, `Hair_Front`, `Hair_Back`, `Arm_L`, `Arm_R`, `Leg_L`, `Leg_R`, `Skirt`, `Bust`, `Eye_L`, `Eye_R`, `Mouth`.
- Standard parameters: `ParamAngleX/Y/Z`, `ParamBodyAngleX/Y/Z`, `ParamBreath`, `ParamEyeLOpen`, `ParamEyeROpen`, `ParamEyeBallX/Y`, `ParamMouthOpenY`, `ParamMouthForm`, `ParamBrowLY`, `ParamBrowRY`.
- Extra parameters: `ParamHairFront`, `ParamHairBack`, `ParamSkirt`, `ParamChest`.
- Physics: hair front/back, skirt, chest, neck ribbons. Use the hidden eye states only if the blink is not driven by `ParamEyeLOpen` / `ParamEyeROpen`.
- Import: Cubism Editor → PSD, keep the 2396 × 4096 canvas, hide the `zz_*` groups before creating parts.

## Cleanup log

- Removed the hidden `Folder 1` backup (21 nodes), stale `Latar Belakang`, and the duplicate nose layer.
- Renamed every remaining layer to ASCII `Part_Subpart` form; no layer names use explicit anatomy terms.
- Fixed the stale draw order: back hair is now behind the body, front hair/ears above the face, and face features above the skin.
- Kept base body layers because they fill the midriff/chest under the outfit; hiding them causes gaps.
- Verified by: reading the written PSD back, re-rendering the active layers at 0.5×, and comparing with the embedded composite (both match).
