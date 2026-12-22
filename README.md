# Aymen Al-Tahmschi

[Open the portfolio](https://aaltahms.github.io/) · [Project library](https://aaltahms.github.io/#work) · [Inspect the FPGA board](https://aaltahms.github.io/#board)

My portfolio covers digital hardware, embedded systems, software and systems design. The interactive project library includes a matrix explorer, CPU instruction replay, control traces, audio comparisons and a wireless hardware demo. It uses static HTML, local fonts, CSS and native browser APIs. No third-party scripts, tracking or autoplay.

## Run locally

From a Git checkout with Python 3 and Make installed, run these commands.

```sh
make build
make serve
```

Open [the preview](http://127.0.0.1:4325/). The build checks local links, IDs, image descriptions, CSS dependencies and the public deep links. It creates a fresh, ignored build directory containing the page, linked media, fonts and both browser demos. GitHub Pages serves the tracked root of the main branch directly with .nojekyll.

## Exploring the projects

The first view shows seven projects. Category filters and All work expose the complete collection. Each project has a stable URL fragment. With JavaScript disabled, project notes and media remain in the page. The board in the header is an AI-generated concept illustration of an Artix-7 development board. Its three selectable features link to examples from my work. The actual leak detector photo and demo are in the wireless project.

## Where the figures come from

- [16-bit CPU](https://aaltahms.github.io/#cpu). The browser traces a 15-word test fixture using the instruction format of my restored 16-bit CPU. The nine final register values, three stored words and final PC are checked against the NVC simulation bench. The restoration is a simulation project.
- [Wireless sensor network](https://github.com/aaltahms/wireless-sensor-network-labs/tree/main/leak-detector). The 15-second clip is an animation. The separate [bench recording](https://www.youtube.com/watch?v=pDxrRaRuCJU) shows both nodes in operation. The timing result uses the 24 main dip trials.
- [Matrix multiplier](https://github.com/aaltahms/fpga-design-and-profiling/blob/main/measurements/matrix-december.csv). Each comparison row stores latency, lookup tables and DSP blocks in that order. These are the December HLS estimates. Board timing for the separate VHDL implementation is in the design note.
- [STM32 control](https://github.com/aaltahms/stm32-real-time-control). The plot uses the plant voltage from the nominal and gain-plus-25 C replays, from 2.0 through 5.2 seconds at 200 ms intervals. Settling times and missed deadlines come from the two recorded board trials with the simulated plant.
- [VoicePrep](https://github.com/aaltahms/voiceprep). The 18-second clip comes from the **[Open Speech Repository](https://www.voiptroubleshooter.com/open_speech/)**, developed by Telchemy. The [example recipe](https://github.com/aaltahms/voiceprep/blob/main/examples/ATTRIBUTION.md) adds rumble and varying gain to the original speech. VoicePrep processed the example with an 80 Hz high-pass filter, 50% levelling and +3 dB gain. Both website WAVs are mono 8 kHz PCM. The player attenuates the louder track to match whole-file RMS and crossfades over 12 ms. The downloadable audio is untrimmed.

The additional browser demos are [SignalForge](https://aaltahms.github.io/signal-forge/) and [ReverseLab](https://aaltahms.github.io/reverse-lab/). The hosted ReverseLab comparison page reads reports. Its optional C/Python runner runs locally.

DM Sans and Instrument Serif are self-hosted under the SIL Open Font License. The license text for each family is in the fonts directory.
