---
repairType: check_engine_light
title: Check-engine light
default_price_range: {low: 122, high: 179, basis: "Diagnosis & testing (RepairPal). The repair price depends on the code."}
uses_sound: false
uses_photo: true
---

# Check-engine light

**repairType (canonical, from the API contract):** `check_engine_light`
**Specific repairs within it (for pricing detail):** `check_engine_diagnosis`, `gas_cap_replacement`, `oxygen_sensor_replacement`, `spark_plug_replacement`, `ignition_coil_replacement`, `catalytic_converter_replacement`
**Sound model label:** none (handled by photo of the dashboard + description)

## Symptoms

- Amber/orange engine-shaped light (or "Check Engine") on the dashboard
- May come with rough idle, hesitation, poor fuel economy, or no change at all
- **Flashing** light = active misfire (serious)

## What it sounds / looks like

- **Visual:** engine-shaped icon, amber/orange. Steady vs. flashing matters most. Note any other lights on at the same time (oil pressure, temperature, battery).
- **Sound:** none specific; rough/shaking idle can point to misfire.
- The light alone **cannot** tell you the cause. The real answer is the stored diagnostic code (e.g. P0420), read with an OBD-II scanner.

## Likely causes (most common first)

From CarMD's 2026 Vehicle Health Index (repairs done in 2025), via [CarPro](https://www.carpro.com/blog/annual-carmd-check-engine-light-report-catalytic-converter-tops-list):

1. Catalytic converter replacement
2. Oxygen (O2) sensor replacement
3. Others in the top 10 include ignition coils/spark plugs, thermostat, and evaporative (EVAP) system parts
4. A loose or faulty gas cap is a classic cheap cause ([KBB](https://www.kbb.com/hyundai/sonata/2026/check-engine-light))

## Safety

- **Steady light, car drives normally:** usually not an emergency; get the code read soon.
- **Flashing light:** **pull over and stop driving**. Continuing can damage the catalytic converter ([Edmunds](https://www.edmunds.com/car-maintenance/dashboard-warning-lights-explained.html); [RepairPal](https://repairpal.com/estimator/honda/civic/2026/check-engine-light-diagnosis-testing-cost)).
- **Check-engine + oil pressure or temperature warning:** stop and get help.

## Typical US price range

| Item | Low | High | Source |
| --- | --- | --- | --- |
| Reading the code | often free at auto-parts stores | | [KBB](https://www.kbb.com/hyundai/sonata/2026/check-engine-light) |
| Diagnosis & testing at a shop (RepairPal average) | $122 | $179 | [RepairPal](https://repairpal.com/estimator/ford/maverick/check-engine-light-diagnosis-testing-cost) |
| Average check-engine repair, 2025 (all causes) | $554 average | | [CarMD via CarPro](https://www.carpro.com/blog/annual-carmd-check-engine-light-report-catalytic-converter-tops-list) |
| Oxygen sensor replacement (average) | $287 average | | [CarMD via CarPro](https://www.carpro.com/blog/annual-carmd-check-engine-light-report-catalytic-converter-tops-list) |
| Catalytic converter replacement (average) | $1,511 average | | [CarMD via CarPro](https://www.carpro.com/blog/annual-carmd-check-engine-light-report-catalytic-converter-tops-list) |

**Fair-range note for the app:** the price depends entirely on the code. The app should push the driver to **get the code read first** (often free), then price the specific repair.

## Common upsells and red flags

- **Expensive repair recommended without showing the code.** Always ask for the code and what it means.
- **Catalytic converter replaced first.** A failing O2 sensor or misfire can trigger converter codes; the root cause should be checked first.
- **Light "fixed" by clearing the code** without a repair. It will come back.
- **Paying a diagnosis fee for a simple code read** that parts stores often do free.
- **Red flag:** a big quote with no code, no explanation, or no test results.

## Questions to ask the mechanic

1. What is the exact code (e.g. P0420), and what does it mean?
2. What tests confirmed this part is the cause, not something upstream?
3. Is the diagnosis fee included in or separate from the repair price?
4. Could it be something simple first, like the gas cap or a sensor?
5. I've seen this repair usually costs about [low] to [high]. Can you explain the difference?

## Follow-up questions to tell causes apart

- "Is the light steady or flashing?" → normal vs. urgent
- "Can you take a photo of the dashboard?" → confirm it's the engine light and see other lights
- "Do you know the code? Many auto-parts stores read it for free." → turns a guess into a specific repair
- "Is the car running rough, shaking, or losing power?" → misfire
- "Did it come on right after filling up with fuel?" → gas cap
