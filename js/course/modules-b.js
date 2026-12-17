// PCB & RF course — modules 8–14 (RF & wireless, production, capstones).
export const COURSE_B = [
  // ───────────────────────────── Module 8 ─────────────────────────────
  {
    id: "m08-antenna-basics",
    num: 8,
    title: "How antennas work",
    level: "RF & wireless",
    minutes: 35,
    summary: "Radio waves, wavelength and resonance explained from scratch, and why a small board’s ground plane is half of its antenna. You finish by placing an ESP32-S3 module so its antenna can actually radiate.",
    objectives: [
      "Calculate the wavelength of a 2.4 GHz signal in air and on a circuit board",
      "Explain why an antenna works best when it is about a quarter of a wavelength long",
      "Describe how the ground plane acts as the other half of a monopole antenna",
      "Distinguish antenna efficiency from antenna gain and relate both to range",
      "Place a module with a PCB antenna correctly at the edge of a board",
    ],
    lessons: [
      {
        id: "m08-l1",
        title: "Waves, wavelength and resonance",
        sections: [
          {
            h: "Ripples you cannot see",
            p: "Drop a pebble in a pond and rings spread outward. A radio signal is the same idea, except the ripples are in electric and magnetic fields and they travel at the speed of light, about 300,000 km every second. Something has to make those ripples: electrons sloshing back and forth in a piece of metal. Push electrons up and down a wire millions or billions of times a second and the changing fields break free and race away into space. That piece of metal is an antenna. Run the film backwards and the same metal catches passing ripples, which nudge its electrons into a tiny matching current that a receiver can amplify. One antenna does both jobs, transmitting and receiving, and it behaves the same way in both directions.",
          },
          {
            h: "Wavelength: the size of a wave",
            p: "Frequency is how many ripples pass each second; wavelength is the distance from one crest to the next. Because every radio wave moves at the same speed in air, the two are locked together: wavelength = speed of light ÷ frequency, written λ = c / f. Bluetooth and Wi-Fi live near 2.44 GHz, which is 2.44 billion ripples a second, so λ = 300,000,000 ÷ 2,440,000,000 ≈ 0.123 m, about 123 mm, roughly the length of a pen. Inside a circuit board things change. FR-4, the glass-fibre material most boards are made of, has a relative permittivity εr of about 4.3–4.6, which slows waves down. A trace on the surface sits half in board and half in air, so the wave feels an effective εr of roughly 3.3 and travels at about 55% of light speed. On the board, the 2.4 GHz wavelength shrinks to about 60–70 mm.",
          },
          {
            h: "Resonance: why antenna length matters",
            p: "Push a child on a swing at just the right moment each time and small shoves build a big arc. Push at random and nothing much happens. That is resonance, and antennas rely on it. A wire has a natural rhythm set by its length: a current wave runs to the open end, bounces back and arrives in step with the next push when the wire is a quarter of a wavelength long. At that length the antenna accepts power easily and radiates it well; too long or too short and much of the energy bounces back toward the radio instead. For 2.4 GHz a quarter wave is about 31 mm in air and noticeably shorter when the antenna is printed on FR-4. A guitar string works the same way, which is why the fret you press decides the note.",
          },
        ],
        keyIdeas: [
          "A radio wave is a travelling ripple in electric and magnetic fields, launched by electrons oscillating in an antenna.",
          "Wavelength = speed of light ÷ frequency; at 2.4 GHz it is about 123 mm in air.",
          "Circuit board material slows waves, so the same signal has a wavelength of about 60–70 mm on an FR-4 trace.",
          "An antenna works best near resonance, typically when its active part is about a quarter wavelength long.",
          "The same antenna transmits and receives equally well; improving one improves the other.",
        ],
        widget: "wavelength",
        widgetIntro: "Set the frequency to 2440 MHz and compare the wavelength in air with the wavelength on FR-4. Then read the quarter-wave and inverted-F lengths and notice how much shorter the on-board versions are.",
      },
      {
        id: "m08-l2",
        title: "The quarter-wave monopole and its missing half",
        sections: [
          {
            h: "Half an antenna and a mirror",
            p: "The textbook antenna is a dipole: two metal arms, each a quarter wavelength long, fed in the middle, making half a wavelength in total. A dipole for 2.4 GHz is about 60 mm long, which is already bigger than many gadgets. Engineers found a shortcut. Keep one quarter-wave arm and replace the other with a large flat sheet of metal. The sheet acts like a mirror, and the electric field sees the arm plus its reflection, which together behave much like a full dipole. This one-armed design is called a monopole, and the sheet is its ground plane. On a circuit board, the ground plane is the copper pour connected to GND. That is the part people forget: the antenna is not only the little squiggle of copper at the edge. The board’s ground copper carries half of the radio current and is as much a part of the antenna as the squiggle.",
          },
          {
            h: "Squeezing it onto a board",
            p: "A straight 31 mm monopole sticking out of a board is fine for a router but awkward in a tag. So designers fold it. The inverted-F antenna, or IFA, runs a short leg up from the ground plane, then bends sideways parallel to the board edge; a second short leg to ground sets the feed point impedance. Folding it again into a zigzag gives the meandered inverted-F, or MIFA, which is what you see printed on the end of most Bluetooth and Wi-Fi modules, including the ESP32-S3-WROOM-1. Tiny ceramic chip antennas pack the same quarter wave into a 3 mm block using high-permittivity ceramic. Each trick buys size at the cost of bandwidth and efficiency, and each makes the antenna more sensitive to what sits around it.",
          },
          {
            h: "Why the ground plane size matters",
            p: "If the ground plane is the mirror, a small mirror makes a poor reflection. A monopole is happiest when its ground plane extends at least a quarter wavelength, about 30 mm, away from the feed point along the board. Shorter boards still work, but the antenna’s resonance shifts, its pattern becomes lopsided and its efficiency drops, sometimes by several decibels. Module makers tune their PCB antennas assuming a reasonable ground plane on the host board, usually stated in the datasheet. Cut the ground plane into islands, or leave it out under the module, and the antenna is detuned before you ever switch it on. That is why the course keeps telling you to pour solid ground and stitch it together: for a radio product, the ground pour is antenna hardware.",
          },
        ],
        keyIdeas: [
          "A monopole is one quarter-wave arm working against a ground plane that acts as the missing second arm.",
          "On a PCB, the GND copper is part of the antenna and carries real radio current.",
          "Inverted-F, meandered and chip antennas fold the quarter wave into a small space at the cost of bandwidth and efficiency.",
          "A ground plane at least about a quarter wavelength long (≈ 30 mm at 2.4 GHz) keeps a small antenna working as designed.",
        ],
        widget: null,
        widgetIntro: "",
      },
      {
        id: "m08-l3",
        title: "Patterns, polarisation, efficiency and range",
        sections: [
          {
            h: "Radiation pattern: no antenna shines equally everywhere",
            p: "A bare light bulb throws light in nearly all directions; a torch concentrates it. Antennas are the same, and the map of where they send energy is called the radiation pattern. A simple monopole radiates in a doughnut shape: strong all around its waist, weak straight off its tip. There is no such thing as a real antenna that radiates perfectly equally in every direction, but that imaginary isotropic antenna is the yardstick. Gain is measured against it in dBi, decibels relative to isotropic. A small PCB antenna might have a peak gain of about +2 dBi in its best direction and −10 dBi in a weak one. When two devices sit in each other’s weak spots, the link can drop out even at close range.",
          },
          {
            h: "Polarisation: which way the wave wiggles",
            p: "The electric field of a radio wave points in a particular direction, and that direction is its polarisation. A vertical monopole launches a vertically polarised wave. A receiving antenna turned at right angles to it sees the wave side-on and can, in theory, pick up almost nothing; in an open field the loss can reach 20 dB. Indoors, walls, floors and furniture bounce and twist the waves so thoroughly that the effect is usually smaller, a few decibels, which is why phones work in any orientation. Still, if two of your devices sit on a desk with their antennas crossed at 90°, try rotating one. A surprising number of ‘range problems’ are really polarisation problems.",
          },
          {
            h: "Efficiency versus gain",
            p: "Efficiency is honesty: of the power the radio pushes in, what fraction actually leaves as radio waves rather than warming up copper, board material, a battery or your hand? A good external antenna might reach 80–90%. A small PCB antenna in a plastic case is often 30–60%. Efficiency is usually quoted in decibels: 50% is −3 dB, 25% is −6 dB. Gain combines efficiency with directivity, the antenna’s talent for concentrating energy in some directions. A directional antenna can have high gain while radiating no more total power; it simply aims it. For a small tag that may be held in any orientation, efficiency is what you can control with good layout, and every decibel lost there is lost in every direction.",
          },
          {
            h: "Why small devices have short range",
            p: "Radio power spreads out like paint over an ever-bigger balloon, so it falls with the square of distance. In decibel terms, doubling the distance costs about 6 dB in free space. Run that backwards and every 6 dB you save doubles your range, while every 6 dB you lose halves it. A small device fights on several fronts: low transmit power to save battery, a compromised antenna that may waste 3–6 dB, a hand or pocket absorbing more, and a phone at the other end with its own small antenna. The radio link budget adds these up. A tag that loses 6 dB to a crowded antenna corner does not lose 6% of its range; it loses half.",
          },
        ],
        keyIdeas: [
          "A radiation pattern shows where an antenna sends energy; small monopoles radiate in a rough doughnut with weak spots.",
          "Crossed polarisation can cost many decibels in open space and a few indoors.",
          "Efficiency is the fraction of power actually radiated; gain adds directivity on top of efficiency.",
          "In free space, every 6 dB gained doubles range and every 6 dB lost halves it.",
        ],
        widget: "rf",
        widgetIntro: "Start with a working link, then lower the antenna gain at one end by 6 dB to mimic a poorly placed antenna. Watch the estimated range roughly halve, then win it back by raising transmit power and notice the battery cost.",
      },
    ],
    quiz: [
      {
        q: "Roughly how long is one wavelength of a 2.4 GHz signal travelling through air?",
        options: ["About 12 mm", "About 31 mm", "About 123 mm", "About 2.4 m"],
        answer: 2,
        explain: "λ = c / f = 300,000,000 ÷ 2,440,000,000 ≈ 0.123 m. About 31 mm is a quarter wavelength, and on FR-4 the wavelength shrinks to about 60–70 mm.",
      },
      {
        q: "Why is the same 2.4 GHz wavelength shorter on a circuit board trace than in air?",
        options: [
          "The board material slows the wave down, so it travels less distance per cycle",
          "Copper conducts faster than air",
          "The frequency doubles inside the board",
          "Solder mask reflects half of the wave",
        ],
        answer: 0,
        explain: "FR-4 has a relative permittivity around 4.3–4.6. A surface trace feels an effective value near 3.3, so the wave travels at roughly 55% of light speed and each cycle covers less distance. The frequency itself does not change.",
      },
      {
        q: "In a quarter-wave monopole antenna on a PCB, what plays the role of the missing second arm?",
        options: [
          "The radio chip’s supply pin",
          "The battery",
          "The solder mask",
          "The board’s ground plane",
        ],
        answer: 3,
        explain: "The ground copper acts as a mirror and carries radio current, so it is half of the antenna. Chopping it up or making it too small detunes the antenna and lowers efficiency.",
      },
      {
        q: "An antenna is said to be 50% efficient. What does that mean?",
        options: [
          "It radiates in only half of all directions",
          "Half the power fed into it leaves as radio waves; the rest becomes heat",
          "It only works half of the time",
          "Its gain is exactly +3 dBi",
        ],
        answer: 1,
        explain: "Efficiency is the fraction of input power actually radiated. 50% is −3 dB. Directions are about the radiation pattern and directivity, which is a separate idea.",
      },
      {
        q: "A layout mistake costs your antenna 6 dB. In free space, what happens to the maximum range?",
        options: [
          "It roughly halves",
          "It drops by about 6%",
          "It drops by about a quarter",
          "It drops to a tenth",
        ],
        answer: 0,
        explain: "Signal power falls with the square of distance, which is 6 dB per doubling of distance. Losing 6 dB therefore halves the range in free space.",
      },
    ],
    project: {
      title: "Build it: Give the antenna a window",
      brief: "This starter holds a battery-powered ESP32-S3 board: the module U1, a 3.3 V regulator U2 with its capacitors, the enable network R1 and C4, and battery pads J1. Everything starts piled in the middle of a 40 × 30 mm board, which is the worst possible spot for a radio. Your job is to move the module so its printed antenna sits at the board edge with nothing in its keep-out, arrange the support parts behind it, route the board and pass the design check without errors.",
      starter: "antenna",
      steps: [
        "Open the project. Tap U1 and find the shaded keep-out rectangle at its antenna end; that end must face outward.",
        "Drag U1 to the top edge of the board, using Rotate if needed so the antenna end points at the edge. Use Measure to confirm the antenna end is within 1 mm of the edge.",
        "Centre U1 along that edge so its keep-out is not squeezed by a corner, then tap U1 and choose Lock.",
        "Drag U2 and C1 to the lower half of the board, at the end farthest from the antenna.",
        "Place C2 and C3 right next to U1’s 3V3 pin, with C3 (100 nF) closest to the pin.",
        "Place R1 and C4 next to U1’s EN pin.",
        "Drag J1 to the bottom edge, as far from the antenna as the board allows.",
        "Set the trace width to 0.5 mm and route the BAT net from J1 to C1 and U2, then the 3V3 net from U2 to C2, C3 and U1.",
        "Set the width back to 0.25 mm and route EN and GND, using Auto-route for anything left. Make sure no trace crosses the keep-out.",
        "Run Check. Tap each error to zoom to it, fix it, and run Check again until no errors remain.",
      ],
      goals: [
        { type: "atEdge", ref: "U1", max: 1, label: "U1’s antenna end is within 1 mm of a board edge" },
        { type: "antennaClear", label: "Nothing sits inside the antenna keep-out" },
        { type: "routed", label: "Every connection is routed" },
        { type: "drc", level: "error", label: "The design check reports no errors" },
      ],
      hints: [
        "If U1 refuses to count as ‘at the edge’, check that the antenna end, not the pin end, is the one touching the edge.",
        "A module in the middle of a long edge works better than one jammed into a corner, because the ground plane extends on both sides.",
        "Auto-route does not know about your intentions; if it threads a trace past the antenna, delete that trace and route it by hand around the other side.",
        "The info bar shows each net’s length when you tap it; short power traces are better traces.",
      ],
      reflection: "Look at the empty copper-free rectangle at the board edge. It may feel like wasted space, but it is the window the antenna radiates through. Which other parts would you be tempted to slip into it on a cramped product, and what would that cost?",
    },
    reference: ["rf-antenna-basics", "rf-antenna-types", "theory-resonance", "theory-decibels", "theory-rf-link-budget", "esp32-s3-module"],
  },

  // ───────────────────────────── Module 9 ─────────────────────────────
  {
    id: "m09-antenna-placement",
    num: 9,
    title: "Antenna placement and keep-outs",
    level: "RF & wireless",
    minutes: 40,
    summary: "Most wireless range problems are placement problems. Learn where an antenna must go, what must stay away from it, and how batteries, connectors, screws, hands and enclosures quietly steal decibels.",
    objectives: [
      "Choose a board edge and position that give a PCB antenna the best chance to radiate",
      "Apply a copper keep-out on every layer under and around an antenna",
      "Identify metal parts and materials that detune an antenna and keep them at a safe distance",
      "Explain how hands, enclosures and device orientation change real-world range",
      "Lay out a ground pour and stitching that support the antenna instead of smothering it",
    ],
    lessons: [
      {
        id: "m09-l1",
        title: "The antenna’s personal space",
        sections: [
          {
            h: "Why the edge, and which edge",
            p: "An antenna radiates into the space around it, so it needs to see space. Put it in the middle of a board and it is surrounded by copper planes, traces and parts that absorb its energy or short-circuit its fields. Put it at the edge and at least half of its surroundings are open air. Module makers such as Espressif recommend that the antenna end either overhangs the host board edge or sits flush against it, with nothing in front of it. The best spot is usually the middle of a long edge, or a corner position the datasheet specifically approves. The middle of an edge lets the ground plane spread out on both sides, which keeps the radiation pattern balanced and the resonance where the designer tuned it.",
          },
          {
            h: "Keep-out means every layer",
            p: "A keep-out is a region where no copper is allowed: no traces, no pours, no vias, no pads. Under a PCB antenna it must apply to every layer, top, bottom and any inner layers, because the radio wave does not care which side the copper is on. A ground pour sitting under the antenna on the bottom layer behaves like a metal plate held against it: the antenna’s fields couple into the plate, its resonant frequency drops and much of its power circulates uselessly instead of radiating. Datasheets draw the keep-out precisely, often extending 10–15 mm beyond the antenna on its open sides. In the PCB designer the keep-out appears automatically when you place a module with a PCB antenna or a trace antenna, and pours stop at its boundary on their own.",
          },
          {
            h: "Ground plane: the counterweight",
            p: "Remember from the last module that the ground plane is the other half of a monopole antenna. That gives placement a second rule: the antenna needs a good ground plane behind it, ideally extending a quarter wavelength, about 30 mm, back from the feed. A small module at the end of a long, solid ground pour is in good shape. The same module on a tiny 15 mm board will be detuned and less efficient, and there is nothing to do about it except accept the loss or move to an antenna designed for small grounds. Keep the ground under the module solid and connected with plenty of vias, avoid long slots that force current to detour, and do not chop the plane into islands near the antenna.",
          },
        ],
        keyIdeas: [
          "Place a PCB antenna at a board edge, preferably the middle of a long edge, with its open end facing outward.",
          "The keep-out under and around an antenna applies to every copper layer, not only the one the antenna is printed on.",
          "Ground copper in front of or under the antenna detunes it; solid ground behind it helps it.",
          "A ground plane roughly a quarter wavelength long behind the antenna lets it work as designed.",
        ],
        widget: null,
        widgetIntro: "",
      },
      {
        id: "m09-l2",
        title: "Metal neighbours that detune",
        sections: [
          {
            h: "What detuning means",
            p: "An antenna is tuned like an instrument: its length and surroundings set the frequency where it resonates. Bring metal close and two things happen. First, the metal adds capacitance, which acts like a heavier string and pulls the resonance lower, perhaps from 2.44 GHz down to 2.3 GHz, where the radio does not operate. Second, the metal soaks up energy, both by reflecting fields back and by eddy currents that turn into heat. The result is the same: a smaller share of the radio’s power escapes. A detuned antenna might lose 2–3 dB; an antenna with a metal part sitting in its near field can lose 10 dB or more, which in free space cuts range to roughly a third.",
          },
          {
            h: "The usual suspects",
            p: "Batteries are the biggest offender. A lithium cell is wrapped in metal or metal foil and sized to fill whatever space is left, which tempts designers to tuck it right behind the antenna. Keep it at the far end of the board. USB connectors have steel shells, and their cables add a long wire that can become an accidental antenna. Coin-cell holders, buzzers, displays with metal frames, shield cans, mounting screws and brass standoffs all count. A useful rule of thumb is to keep metal at least 10–15 mm from a 2.4 GHz PCB antenna, and to keep it out of the area in front of the antenna entirely. When something must be close, put it behind the antenna, on the ground plane side, rather than beside or in front of it.",
          },
          {
            h: "Traces and parts near the antenna",
            p: "Small things matter too. A trace running along the board edge past the antenna acts as a parasitic element, a second piece of metal that resonates with the first and steals energy or reshapes the pattern. Digital lines carrying fast edges near the antenna also leak noise straight into the receiver, desensitising it. Route signals away from the antenna end and let the ground pour act as a buffer between them. Buttons and LEDs are tempting to place at the board edge too, because that is where fingers and eyes are. Put them along the other edges. If a part must sit near the antenna, choose the smallest, least metallic option and test it.",
          },
        ],
        keyIdeas: [
          "Nearby metal pulls an antenna’s resonance lower and absorbs energy; both reduce range.",
          "Batteries, USB shells, screws, standoffs and displays should stay at least 10–15 mm away and never in front of the antenna.",
          "Traces along the edge beside an antenna act as parasitic elements and inject digital noise.",
          "If metal must be near, place it behind the antenna on the ground-plane side.",
        ],
        widget: "antennasandbox",
        widgetIntro: "Drag the battery, the USB shell and the screws toward the antenna and watch the keep-out status, efficiency and estimated range change. Then find the arrangement that keeps the board small without losing more than 1 dB.",
      },
      {
        id: "m09-l3",
        title: "Hands, enclosures and orientation",
        sections: [
          {
            h: "People are mostly salty water",
            p: "The human body is a poor place for a radio wave. Tissue is mostly salty water, which has a very high permittivity and absorbs 2.4 GHz energy readily; microwave ovens work near the same frequency for exactly that reason. A hand wrapped around a device, or a device in a back pocket, can cost 5–15 dB. You cannot stop people holding things, but you can make sure the antenna end is the part least likely to be covered: the top of a handheld, the outer face of a wearable, the end that sticks out of a pocket. Write down how the product will be held and worn before choosing which edge gets the antenna.",
          },
          {
            h: "Plastic is not invisible",
            p: "Plastic enclosures let radio through, but they are not empty space. Common plastics have a relative permittivity of about 2.5–3.5, so a wall pressed against the antenna slows the wave a little and drags the resonance down, often by tens of megahertz. Keep a few millimetres of air between the antenna and the enclosure if you can, and expect to re-tune the matching network with the board inside its case. Avoid metallic paints, chrome effects, carbon-filled plastics and conductive coatings near the antenna; they can block it almost completely. A metal enclosure needs a deliberate opening or an external antenna, because a closed metal box is a shield, not a window.",
          },
          {
            h: "Two devices facing each other",
            p: "Range depends on both ends of the link. Two tags with monopole-style antennas lying flat on a table may each be pointing a weak spot at the other, or be cross-polarised, and lose 10 dB or more compared with a better orientation. When you test range, try several orientations and record the worst case, because users will find it. When you design a pair of devices, such as a sensor and a base station, think about how each will usually be mounted and align their antennas so they share the same polarisation and face each other with their strong sides. In real rooms reflections soften all of this, but a few decibels saved here are free range.",
          },
        ],
        keyIdeas: [
          "Hands and bodies absorb 2.4 GHz energy; put the antenna where it is least likely to be covered.",
          "Plastic walls lower the resonance slightly; leave an air gap and tune inside the final enclosure.",
          "Metallic paints, conductive coatings and metal cases block radio and need an antenna opening or an external antenna.",
          "Test range in several orientations and design paired devices so their antennas share polarisation.",
        ],
        widget: null,
        widgetIntro: "",
      },
    ],
    quiz: [
      {
        q: "Your antenna keep-out is clear on the top layer, but the bottom-layer GND pour runs under the antenna. What happens?",
        options: [
          "Nothing; only the top layer matters for a top-layer antenna",
          "The antenna gains a reflector and range improves",
          "The antenna is detuned and loses efficiency because the copper under it couples to its fields",
          "The design check ignores it because it is ground",
        ],
        answer: 2,
        explain: "Radio fields pass straight through the thin board. Copper on any layer under the antenna acts like a metal plate held against it, lowering its resonance and absorbing power. Keep-outs apply to every layer.",
      },
      {
        q: "Where is the best place for a module with a PCB antenna on a rectangular board?",
        options: [
          "In the centre, surrounded by ground pour for shielding",
          "Under the battery, to save space",
          "Anywhere, as long as the module has a metal can",
          "At the middle of a long edge with the antenna end flush with or past the edge",
        ],
        answer: 3,
        explain: "The antenna needs open space on its open sides and a balanced ground plane behind it. The middle of a long edge gives both. The module’s can shields the radio chip, not the antenna.",
      },
      {
        q: "Why is a lithium battery placed right next to the antenna such a problem?",
        options: [
          "The battery voltage is too high for the antenna",
          "Its metal casing detunes the antenna and absorbs energy",
          "Batteries emit 2.4 GHz noise",
          "The antenna drains the battery faster",
        ],
        answer: 1,
        explain: "A battery is a large lump of metal. Close to the antenna it adds capacitance, shifting the resonance lower, and absorbs radiated energy. Keep it at the far end of the board.",
      },
      {
        q: "You test a product in free air and it reaches 40 m. Inside its plastic case, range falls noticeably. What is the most likely fix?",
        options: [
          "Use a thicker case",
          "Re-tune the matching network with the board inside the case and keep a small air gap to the wall",
          "Remove the ground plane",
          "Increase the crystal frequency",
        ],
        answer: 1,
        explain: "Plastic has a permittivity of about 2.5–3.5 and pulls the resonance lower. Tuning the match in the final enclosure, and keeping a little air between antenna and wall, recovers most of the loss.",
      },
      {
        q: "Two identical tags lie flat on a table with their antennas pointing at each other end-to-end. Why might the link be weak?",
        options: [
          "Identical antennas cancel each other",
          "Tables reflect all radio waves",
          "Bluetooth only works vertically",
          "Each antenna points its weak tip, the null of its doughnut pattern, at the other",
        ],
        answer: 3,
        explain: "A monopole-like antenna radiates least off its tip. End-to-end placement points both weak spots at each other. Rotating one device often gains many decibels.",
      },
    ],
    project: {
      title: "Build it: Ground the board, not the antenna",
      brief: "Same ESP32-S3 battery board as before, but now you will add the copper that makes it a real radio product: a ground pour on both layers that supports the antenna without creeping into its keep-out, a grid of stitching vias, and a battery position that keeps the cell well away from the antenna end. The target is a board with no errors and no warnings at all.",
      starter: "antenna",
      steps: [
        "Drag U1 to the middle of the top edge with its antenna end facing out, confirm with Measure that the antenna end is within 1 mm of the edge, then Lock it.",
        "Drag J1, the battery pads, to the bottom edge, at least 20 mm from the antenna end. The real battery will sit near these pads, so this decides where the metal goes.",
        "Place U2 and C1 near J1, then C2 and C3 close to U1’s 3V3 pin and R1 with C4 near the EN pin.",
        "Route BAT and 3V3 at 0.5 mm width, then route EN. Leave GND unrouted for now.",
        "Press Pour GND and choose both layers. Tap the pour near the antenna and check that it stops at the keep-out outline.",
        "Look for ground islands: small patches of pour cut off by traces. Move or reroute the trace that isolates them.",
        "Press Stitch vias to add a grid of GND vias tying the top and bottom pours together, especially along the edge behind the module.",
        "Route any GND pads the pour did not connect, using a short trace and a via down to the bottom pour.",
        "Run Check and fix every warning as well as every error, such as a decoupling capacitor too far from its pin.",
      ],
      goals: [
        { type: "atEdge", ref: "U1", max: 1, label: "U1’s antenna end is within 1 mm of a board edge" },
        { type: "antennaClear", label: "Nothing, not even pour, sits inside the antenna keep-out" },
        { type: "pour", net: "GND", layer: "any", label: "A GND pour covers the board" },
        { type: "stitching", net: "GND", minVias: 8, label: "At least 8 GND stitching vias" },
        { type: "drc", level: "warn", label: "No DRC errors or warnings" },
      ],
      hints: [
        "If the pour leaves thin slivers of copper between traces, move the trace a little or add a stitching via to anchor the sliver to the other layer.",
        "Stitching vias along the board edge behind the module help the ground plane behave as one solid mirror for the antenna.",
        "A warning about a decoupling capacitor usually means C3 is a few millimetres too far from U1’s 3V3 pin; slide it closer and re-route.",
        "Try the antenna sandbox from this module with your real layout in mind before deciding where J1 goes.",
      ],
      reflection: "Your board now has a solid ground plane, a clean window for the antenna and the battery parked at the far end. If marketing asked you to shrink the board to 25 mm long, which of these choices would you defend first, and why?",
    },
    reference: ["rf-antenna-placement", "rf-antenna-basics", "pcb-ground-planes-return-paths", "esp32-s3-module", "lipo-battery"],
  },

  // ───────────────────────────── Module 10 ─────────────────────────────
  {
    id: "m10-matching-and-rf-traces",
    num: 10,
    title: "50 Ω feed lines and matching networks",
    level: "RF & wireless",
    minutes: 45,
    summary: "Why radio designers obsess over 50 Ω, how to build a 50 Ω trace on an ordinary two-layer board, and how a three-part matching network fixes the mismatch between a chip and its antenna.",
    objectives: [
      "Explain when a trace starts behaving as a transmission line and what characteristic impedance means",
      "Compare microstrip and grounded coplanar waveguide for a 50 Ω feed on 1.6 mm FR-4",
      "Interpret S11, return loss and VSWR and convert between them",
      "Describe how a π matching network is placed and tuned with a vector network analyser",
      "Route a short, via-free 50 Ω antenna feed with a via fence",
    ],
    lessons: [
      {
        id: "m10-l1",
        title: "When a trace becomes a transmission line",
        sections: [
          {
            h: "Electrically long",
            p: "For slow signals a trace is just a wire: the voltage is the same at both ends at any instant. At high frequencies that stops being true. If a trace is a sizeable fraction of a wavelength long, one end can be at a crest while the other is at a trough. Engineers use a rule of thumb: once a trace is longer than about a tenth of a wavelength, it is electrically long and must be treated as a transmission line, a guided path for waves. At 2.4 GHz on FR-4, with a wavelength of 60–70 mm, a tenth is only about 6–7 mm. The feed from a radio chip to its antenna is often longer than that, so it must be designed, not just drawn.",
          },
          {
            h: "Characteristic impedance",
            p: "A wave travelling along a line carries voltage and current in a fixed ratio, like the ratio of pressure to flow in a long hose. That ratio is the line’s characteristic impedance, written Z0 and measured in ohms. It does not depend on the line’s length at all. It depends on geometry and materials: how wide the trace is, how far it is from its ground plane, how close any side grounds are, and the permittivity of the board. A wider trace or a thinner board lowers Z0; a narrower trace or more distance raises it. When the wave reaches something with the same impedance, such as an antenna that also looks like 50 Ω, it flows smoothly in. When the impedance changes suddenly, part of the wave bounces back, like an echo off the end of a pipe.",
          },
          {
            h: "Why 50 Ω?",
            p: "Fifty ohms is a historical compromise that became a universal agreement. For air-filled coaxial cable, about 30 Ω carries the most power before arcing and about 77 Ω gives the lowest loss; 50 Ω sits between the two and is easy to make. Because cables, connectors, test instruments, amplifiers and radio chips all standardised on it, designing everything to 50 Ω means any part can be plugged into any other without reflections. Your radio chip’s datasheet specifies the impedance its RF pin wants to see, often 50 Ω, sometimes a complex value that a matching network must convert. Your job on the board is to carry that 50 Ω faithfully from chip to antenna, and to provide a place to correct the antenna if it is not quite 50 Ω.",
          },
        ],
        keyIdeas: [
          "A trace longer than about λ/10, roughly 6–7 mm at 2.4 GHz on FR-4, behaves as a transmission line.",
          "Characteristic impedance Z0 is set by trace width, height above ground, side gaps and board permittivity, not by length.",
          "A sudden change in impedance reflects part of the wave back toward the source.",
          "50 Ω is the universal standard, so chips, cables, instruments and antennas can be connected without reflections.",
        ],
        widget: "impedance",
        widgetIntro: "Choose microstrip on a 1.6 mm board with εr 4.5 and drag the trace width until Z0 reads 50 Ω. Then halve the board height and see how much narrower the 50 Ω trace becomes.",
      },
      {
        id: "m10-l2",
        title: "Microstrip or coplanar waveguide?",
        sections: [
          {
            h: "Microstrip: a trace over a plane",
            p: "The simplest transmission line on a board is microstrip: a trace on the top layer with a solid ground plane directly underneath. The wave travels in the board material between them, partly leaking into the air above. On a standard 1.6 mm, two-layer FR-4 board, the ground plane is 1.6 mm away, and a 50 Ω microstrip has to be about 3 mm wide. That is wider than the pads of a QFN radio chip or a 0402 capacitor, so the trace would need awkward tapers. On a four-layer board, the first ground plane sits only about 0.1–0.2 mm below the top layer, and a 50 Ω microstrip shrinks to about 0.2–0.35 mm, which is one reason serious RF products use four layers.",
          },
          {
            h: "CPWG: bring the ground alongside",
            p: "Grounded coplanar waveguide, or CPWG, solves the two-layer problem. The RF trace still runs over a bottom ground plane, but top-layer ground copper also runs along both sides of it, separated by a narrow gap. The side grounds pull the fields in close, so the impedance is set mostly by the trace width and the gap rather than by the board thickness. On a 1.6 mm two-layer FR-4 board, a 50 Ω CPWG trace is roughly 1 mm wide with gaps of about 0.15–0.2 mm, small enough to meet chip pads gracefully. The side grounds must be stitched to the bottom plane with a row of vias along each side, called a via fence, or they behave like loose strips of copper rather than solid walls.",
          },
          {
            h: "Keep the feed short, straight and on one layer",
            p: "Every RF feed should be as short as you can make it. Even a perfect 50 Ω line loses a little energy as heat, and every bend, pad change and gap is a small bump in impedance. Avoid vias on the RF path: a via adds roughly 0.5–1 nH of inductance and an impedance step, enough to matter at 2.4 GHz. Route the feed on the top layer from the chip pin, through the matching parts, to the antenna, ideally in a straight line. If a turn is unavoidable, use gentle 45° corners or a curve rather than a sharp right angle. Keep other traces away from it, keep solid ground underneath it, and never route anything under it on the bottom layer.",
          },
        ],
        keyIdeas: [
          "On a 1.6 mm two-layer board, 50 Ω microstrip needs a trace about 3 mm wide.",
          "CPWG adds side grounds, giving 50 Ω at about 1 mm wide with 0.15–0.2 mm gaps on the same board.",
          "The side grounds of CPWG must be tied to the plane below with a via fence.",
          "RF feeds should be short, straight, on one layer and free of vias.",
        ],
        widget: "stackup",
        widgetIntro: "Compare the two-layer 1.6 mm stackup with a four-layer one. Notice how close the first inner plane is to the top copper on four layers; that distance is what makes narrow 50 Ω traces possible.",
      },
      {
        id: "m10-l3",
        title: "Reflections, S11 and the π network",
        sections: [
          {
            h: "Echoes on the line",
            p: "Shout down a long pipe that ends in open air and an echo returns. A radio wave meeting an impedance mismatch does the same thing: part of it reflects toward the radio, part continues into the antenna. The fraction reflected depends on how different the two impedances are. An antenna that looks like 50 Ω absorbs everything; one that looks like 25 Ω or 100 Ω reflects about a ninth of the power. Real small antennas rarely look like a neat 50 Ω. Their impedance has a resistive part, which turns power into radiation, and a reactive part, written jX, which stores energy and hands it back. Nearby plastic, metal and ground changes both. That is why every good RF layout includes a matching network.",
          },
          {
            h: "S11, return loss and VSWR",
            p: "Engineers describe reflections with a few equivalent numbers. S11 is the ratio of reflected to incoming signal, usually given in decibels. An S11 of −10 dB means 10% of the power comes back and 90% goes into the antenna. Return loss is the same number with the sign flipped: 10 dB. VSWR, voltage standing wave ratio, expresses it as the ratio of peaks to dips in the standing wave on the line: −10 dB corresponds to a VSWR of about 1.9, and a perfect match is 1.0. The useful number is mismatch loss: at −10 dB only about 0.46 dB is lost, which is fine. At −3 dB, half the power bounces back and the loss is 3 dB, which halves range in combination with the rest of a small device’s losses.",
          },
          {
            h: "The π network",
            p: "A π network is three small parts arranged like the Greek letter π: a capacitor or inductor from the line to ground, a series part in the line, and another part from the line to ground on the far side. Choosing the right values can transform almost any antenna impedance into 50 Ω at the frequency you care about. On the board, place the three pads in a tight row on the feed line, near the antenna, with ground pads connected straight down to the plane by vias. Reference designs give starting values, for example a series 3.9 nH inductor with small shunt capacitors around 0.5–1 pF. Many designers fit a 0 Ω resistor in the series spot and leave the shunts empty at first, then tune.",
          },
          {
            h: "Tuning with a vector network analyser",
            p: "A vector network analyser, or VNA, sends a sweep of frequencies down a cable and measures what comes back, showing S11 and the antenna’s impedance on a chart. Affordable hobby VNAs cover 2.4 GHz. To tune, solder a short coaxial pigtail at the matching network input, calibrate the VNA at the end of that cable, measure the antenna with the board in its final enclosure and with the battery fitted, then calculate and fit new match values and measure again. Aim for an S11 of −10 dB or better across the whole band, 2.40–2.48 GHz. Without a VNA, use the module or chip maker’s reference values and copy their layout as exactly as you can.",
          },
        ],
        keyIdeas: [
          "Mismatched impedance reflects power back toward the radio instead of into the antenna.",
          "S11 of −10 dB means 10% reflected, a return loss of 10 dB, VSWR about 1.9 and only about 0.46 dB lost.",
          "A π network of one series and two shunt parts can match an antenna to 50 Ω at one frequency band.",
          "Tune the match with a VNA, with the board in its enclosure and the battery fitted.",
        ],
        widget: "matching",
        widgetIntro: "Enter an antenna impedance of 30 + j20 Ω and compare S11 and mismatch loss before and after the suggested network. Then try 50 + j0 and see why no matching parts are needed.",
      },
    ],
    quiz: [
      {
        q: "At 2.4 GHz on FR-4, roughly how long can a trace be before it must be treated as a transmission line?",
        options: ["About 6–7 mm", "About 0.6 mm", "About 60 mm", "About 1 m"],
        answer: 0,
        explain: "The rule of thumb is λ/10. The on-board wavelength is about 60–70 mm, so a tenth is about 6–7 mm. Most antenna feeds are near or beyond this.",
      },
      {
        q: "Which change raises the characteristic impedance of a microstrip trace?",
        options: [
          "Making the trace wider",
          "Making the board between trace and ground thinner",
          "Making the trace narrower",
          "Making the trace longer",
        ],
        answer: 2,
        explain: "A narrower trace has less capacitance to the ground plane, so Z0 goes up. Length does not affect Z0 at all; it only affects loss and phase.",
      },
      {
        q: "Why is CPWG popular for 50 Ω feeds on two-layer boards?",
        options: [
          "It needs no ground plane",
          "It removes the need for a matching network",
          "It can only be made on four-layer boards",
          "It reaches 50 Ω with a trace about 1 mm wide instead of about 3 mm",
        ],
        answer: 3,
        explain: "Side grounds pull the fields close to the trace, so the impedance depends on width and gap rather than the 1.6 mm board thickness, giving a trace that fits chip pads.",
      },
      {
        q: "An antenna measures S11 = −10 dB across the band. How much power is lost to the mismatch?",
        options: ["About 0.46 dB", "About 10 dB", "About 3 dB", "None"],
        answer: 0,
        explain: "−10 dB means 10% of the power is reflected, leaving 90% delivered. That is a mismatch loss of about 0.46 dB, which is generally considered good.",
      },
      {
        q: "Why should the RF feed avoid vias?",
        options: [
          "Vias cannot carry radio frequencies",
          "The design check forbids all vias near radios",
          "Each via adds inductance and an impedance step that reflects and loses signal",
          "Vias make the board thicker",
        ],
        answer: 2,
        explain: "A via adds roughly 0.5–1 nH and a change of geometry, enough to disturb a 50 Ω line at 2.4 GHz. Vias are welcome next to the feed, as a fence, but not in it.",
      },
      {
        q: "Where should you measure an antenna when tuning its matching network?",
        options: [
          "In free air, without the case, for the cleanest numbers",
          "In its final enclosure, with the battery and other parts fitted",
          "Only in a metal shield box",
          "It does not matter as long as the VNA is calibrated",
        ],
        answer: 1,
        explain: "The enclosure, battery and nearby parts shift the antenna impedance. A match tuned in free air may be wrong in the real product.",
      },
    ],
    project: {
      title: "Build it: A 50 Ω road from chip to antenna",
      brief: "This starter is an nRF52832 Bluetooth chip with a printed trace antenna AE1 and a π matching network: C2 shunt at the chip, L1 in series, C1 shunt at the antenna side. Your task is to lay out the RF path as a real engineer would: antenna at the edge, matching parts in a tight straight row, a short 50 Ω feed on the top layer with no vias, solid ground beneath and a via fence beside it.",
      starter: "rf",
      steps: [
        "Drag AE1 to the top edge with its open end at the edge. Use Measure to check it is within 1 mm, then Lock it.",
        "Drag U1 just below AE1 and rotate it so its ANT pin faces the antenna feed.",
        "Place C2 right at U1’s ANT pin, L1 next in line, and C1 beside AE1’s FEED pad, so the three form a straight row; keep L1 within 3 mm of the ANT pin.",
        "Open the impedance tool from this module, choose CPWG on a 1.6 mm two-layer board and note the trace width it gives for 50 Ω.",
        "Set the toolbar trace width to that value and the layer to Top.",
        "Route ANT from U1’s ANT pin to C2 and L1, then ANTF from L1 to C1 and AE1 FEED, without switching layers.",
        "Place Y1, C3 and C4 close to U1’s crystal pins and C5 and C6 near the VDD pins, then route them and the power pads at normal width.",
        "Press Pour GND on both layers, then tap the ANTF trace and press Via fence.",
        "Tap the ANTF net and read Z0 in the info bar; if it is outside 44–56 Ω, adjust the width and reroute.",
        "Run Check and fix any errors.",
      ],
      goals: [
        { type: "impedance", net: "ANTF", target: 50, tol: 6, label: "The ANTF feed is 50 Ω ± 6 Ω" },
        { type: "viaFence", net: "ANTF", maxSpacing: 2.5, label: "A GND via fence runs along ANTF, vias no more than 2.5 mm apart" },
        { type: "near", a: "L1", b: "U1", pin: "ANT", max: 3, label: "L1 sits within 3 mm of U1’s ANT pin" },
        { type: "atEdge", ref: "AE1", max: 1, label: "The trace antenna is at the board edge" },
        { type: "antennaClear", label: "Nothing sits inside the antenna keep-out" },
        { type: "routed", label: "Every connection is routed" },
      ],
      hints: [
        "If the matching parts will not fit in a straight line, rotate L1 by 90° so its pads line up with the feed.",
        "The pour’s gap to the RF trace is what makes it coplanar waveguide; a gap that is too wide pushes Z0 up.",
        "If the via fence leaves big spaces, shorten the feed: a shorter line needs fewer vias and loses less.",
        "Keep the crystal and its capacitors on the opposite side of U1 from the antenna feed.",
      ],
      reflection: "You placed three parts whose values you did not choose. In a real product you would measure the antenna with a VNA and change them. Why is it worth reserving those three pads even if the reference values turn out to be perfect?",
    },
    reference: ["rf-matching-networks", "pcb-controlled-impedance", "theory-reactance-impedance", "theory-decibels", "nrf52-ble-soc"],
  },

  // ───────────────────────────── Module 11 ─────────────────────────────
  {
    id: "m11-shielding-and-interference",
    num: 11,
    title: "Shielding, interference and coexistence",
    level: "RF & wireless",
    minutes: 45,
    summary: "How metal blocks radio waves, why a slot can undo a shield, how stitching vias keep return currents tidy, and how to stop clocks, regulators and two radios from interfering with each other.",
    objectives: [
      "Explain shielding by reflection and absorption and use skin depth to judge how thick a shield must be",
      "Predict how much an aperture or slot weakens a shield and size stitching vias at λ/20",
      "Identify common noise sources on a wireless board and the harmonics that land in the radio band",
      "Use spacing, ferrite beads and layout to reduce crosstalk and conducted noise",
      "Describe how Wi-Fi and Bluetooth share the 2.4 GHz band on one device",
    ],
    lessons: [
      {
        id: "m11-l1",
        title: "How metal blocks waves",
        sections: [
          {
            h: "Reflection and absorption",
            p: "A shield is a metal wall between a noisy circuit and the world, or between the world and a sensitive one. It works in two ways. First, a radio wave arriving at a good conductor sees a huge impedance mismatch, so most of it bounces off, just as light reflects from a mirror. Second, whatever does enter the metal induces currents that turn its energy into heat as it travels inward, so it fades with depth. Together these give shielding effectiveness, measured in decibels. A solid copper or tin-plated steel can, properly soldered down, can give 40–80 dB at 2.4 GHz, reducing power by ten thousand to a hundred million times.",
          },
          {
            h: "Skin depth",
            p: "High-frequency current does not use the whole thickness of a conductor; it crowds into a thin layer near the surface. The depth at which it has faded to about 37% is the skin depth. In copper it is about 65 µm at 1 MHz, 6.6 µm at 100 MHz and only about 1.3 µm at 2.4 GHz. Every skin depth of metal attenuates a wave by about 8.7 dB. So a typical 0.2 mm shield can is well over a hundred skin depths thick at 2.4 GHz, and absorption is enormous. The lesson cuts both ways: at radio frequencies thin metal shields superbly, while low-frequency magnetic fields, from motors or transformers, sail through thin copper and need thick metal or special magnetic alloys.",
          },
          {
            h: "Holes are the weak spot",
            p: "A shield is only as good as its biggest gap. A long slot in a shield acts as a slot antenna and lets waves through as if the metal were barely there, once its length approaches half a wavelength, about 62 mm at 2.4 GHz. A rough rule for leakage through an opening is that shielding ≈ 20 log(λ ÷ 2L) dB, where L is the longest dimension of the gap. A 6 mm slot at 2.4 GHz still gives about 20 dB; a 30 mm seam gives only about 6 dB. That is why shields use many small round holes rather than one long one, why cans are soldered all the way round or held by closely spaced tabs, and why a missing screw in a metal case can matter.",
          },
          {
            h: "Shield cans on circuit boards",
            p: "On a PCB, a shield can is a small folded metal box soldered over the radio section. Underneath, the board provides the floor: a solid ground plane, with a ring of ground pad around the can’s edge stitched to the plane by vias every couple of millimetres. Signals must enter the box somewhere, through gaps in the wall or on inner layers, so plan those entry points. Modules like the ESP32-S3-WROOM-1 already have a can over the chip, which is one reason modules are certified and easy to use. Notice that the antenna is always outside the can: you shield the noisy electronics, never the part whose job is to radiate.",
          },
        ],
        keyIdeas: [
          "Shields work by reflecting most of a wave and absorbing what enters the metal.",
          "Copper’s skin depth at 2.4 GHz is about 1.3 µm, so thin metal shields RF very effectively.",
          "Apertures leak: shielding through a gap ≈ 20 log(λ ÷ 2L), so many small holes beat one long slot.",
          "A PCB shield needs a solid ground floor and a stitched ground ring; the antenna always stays outside it.",
        ],
        widget: "shielding",
        widgetIntro: "Set the frequency to 2.4 GHz and lengthen the slot from 2 mm to 60 mm. Watch the leakage rise until the shield barely helps, then compare with a tenth of the frequency.",
      },
      {
        id: "m11-l2",
        title: "Return paths and stitching",
        sections: [
          {
            h: "Every signal comes home",
            p: "Electric current always flows in a loop. When a signal leaves a chip along a trace, an equal current returns to the chip through ground. At low frequencies that return current takes the path of least resistance and spreads across the plane. At high frequencies it takes the path of least inductance, which is the path that keeps the loop smallest: directly underneath the signal trace, following it like a shadow. As long as there is solid ground under the trace, the loop is tiny, its magnetic field mostly cancels and very little radiates. This is the real reason designers insist on continuous ground planes: a plane is a superhighway for return currents, letting each signal’s shadow sit right beneath it.",
          },
          {
            h: "Slots and splits make antennas",
            p: "Cut a slot in the ground plane across a trace’s path and the shadow current can no longer follow. It detours around the end of the slot, and the loop formed by the signal and its return suddenly encloses a large area. A big loop carrying fast-changing current is a magnetic antenna. It radiates noise, picks up noise and couples into neighbouring traces. The same thing happens when a trace crosses from one ground island to another, or when a row of closely spaced via holes perforates the plane into a slot. Before routing across any gap in the plane, ask where the return current will go, and either reroute the signal or bridge the gap with ground copper and vias.",
          },
          {
            h: "Stitching vias and via fences",
            p: "A two-layer board with pours on both sides has two ground planes. Stitching vias connect them in many places so they act as one, giving return currents a short path between layers and stopping the board edges and pour fragments from resonating like little antennas. The spacing rule comes from the wavelength: keep stitching vias closer than λ/20 at the highest frequency you care about. At 2.4 GHz on FR-4 that is about 3 mm; designers often use 2–2.5 mm near RF parts and 5–10 mm elsewhere. A via fence is the same idea in a line, running along both sides of an RF trace or along the board edge, forming a wall that keeps fields in and noise out.",
          },
        ],
        keyIdeas: [
          "At high frequency the return current flows directly beneath its signal trace, keeping the loop small.",
          "Slots, splits and islands in the ground plane force return detours that make loops radiate.",
          "Stitching vias tie the top and bottom pours together into one ground; keep them under λ/20 apart near RF.",
          "At 2.4 GHz on FR-4, λ/20 is about 3 mm, so fences of 2–2.5 mm are common.",
        ],
        widget: "returnpath",
        widgetIntro: "Run the signal over the solid plane, then add a slot under it. Watch the return current swing around the slot and the radiated field estimate jump, then bridge the slot and see it fall back.",
      },
      {
        id: "m11-l3",
        title: "Noise sources, harmonics and coexistence",
        sections: [
          {
            h: "Clocks, edges and harmonics",
            p: "A square wave is secretly a sum of sine waves: its basic frequency plus a ladder of harmonics at multiples of it. The sharper the edges, the higher up the ladder the energy reaches. A 40 MHz crystal clock, like the one in an ESP32-S3, has its 60th harmonic at exactly 2400 MHz, and a 32 MHz clock lands its 75th there too. These harmonics are tiny, but a radio receiver is listening for signals around a billionth of a milliwatt, so tiny is enough. Switching regulators flip their transistors in nanoseconds and spray broadband noise. Keep clocks, crystals and switchers compact, with their loops small and their ground solid, and keep them away from the antenna and its feed.",
          },
          {
            h: "Crosstalk and the 3W rule",
            p: "Two traces running side by side are coupled by their electric and magnetic fields, so fast edges on one induce little spikes on the other. This is crosstalk, and it grows with parallel length and shrinks quickly with spacing and with a ground plane close underneath. A handy guideline, the 3W rule, says to keep the centre-to-centre distance between traces at least three times the trace width; that cuts coupling to a few percent. For RF feeds and crystal lines be more generous still, and put a grounded guard of pour, stitched with vias, between them and anything noisy. Avoid running I²C, SPI or USB lines along the antenna feed even briefly.",
          },
          {
            h: "Ferrite beads and filtering",
            p: "Some noise arrives through the power supply rather than through the air. A ferrite bead is a tiny part that looks like a plain wire to DC but like a resistor of hundreds of ohms at 100 MHz and above, turning high-frequency noise into a little heat. Placed in the supply line to a radio or sensor, with a capacitor to ground on the far side, it forms a filter that keeps noise from one section reaching another. Beware two traps: a bead’s impedance collapses when it carries a lot of DC current, so check the rating at your load; and a bead with a capacitor can resonate, so use the decoupling tool and the datasheet to choose sensible values.",
          },
          {
            h: "Wi-Fi and Bluetooth sharing the air",
            p: "Wi-Fi and Bluetooth Low Energy both live in the same 2.40–2.48 GHz band. On the ESP32-S3 they share one radio and one antenna, and the chip’s coexistence logic time-shares them, so heavy Wi-Fi traffic leaves less time for Bluetooth. BLE helps itself by hopping among 40 narrow channels and by placing its three advertising channels, 2402, 2426 and 2480 MHz, in the gaps between the popular Wi-Fi channels 1, 6 and 11. When a product has two separate radios on one board, separate their antennas as far as the board allows, ideally at opposite ends and at right angles, aiming for 20 dB or more isolation, and coordinate their transmissions in firmware.",
          },
        ],
        keyIdeas: [
          "Sharp edges create harmonics; 40 MHz × 60 and 32 MHz × 75 both land at 2400 MHz.",
          "Crosstalk grows with parallel length and shrinks with spacing; the 3W rule keeps coupling low.",
          "Ferrite beads plus capacitors filter supply noise, but beads lose effect at high DC current.",
          "Wi-Fi and BLE share 2.4 GHz; one chip time-shares, two radios need separated antennas and coordination.",
        ],
        widget: "crosstalk",
        widgetIntro: "Set two 0.2 mm traces running 20 mm side by side and move them apart until the 3W rule is met. Then shorten the parallel run and lower the height above the plane, and compare which change helps most.",
      },
    ],
    quiz: [
      {
        q: "Why does a thin copper shield work well at 2.4 GHz but poorly against a low-frequency magnetic field?",
        options: [
          "Copper is magnetic only at high frequencies",
          "Low-frequency fields travel faster",
          "The skin depth is tiny at 2.4 GHz, so thin metal is many skin depths thick, but at low frequency the skin depth is much larger",
          "Radio waves cannot pass through solder",
        ],
        answer: 2,
        explain: "Skin depth in copper is about 1.3 µm at 2.4 GHz but tens of micrometres or more at low frequencies, so the same sheet provides far less absorption at low frequency.",
      },
      {
        q: "Which aperture leaks the most 2.4 GHz energy out of a shield can?",
        options: [
          "Twenty round holes 1 mm across",
          "One slot 30 mm long and 0.5 mm wide",
          "Four 2 mm holes at the corners",
          "A 3 mm hole for a test point",
        ],
        answer: 1,
        explain: "Leakage depends on the longest dimension of each opening. A 30 mm slot approaches half a wavelength (≈ 62 mm) and shields only about 6 dB; small holes leak far less even in large numbers.",
      },
      {
        q: "A fast signal trace crosses a long slot in the ground plane. What happens?",
        options: [
          "Nothing; the return current jumps the slot",
          "The trace’s impedance drops to zero",
          "The slot shields the signal",
          "The return current detours around the slot, making a large loop that radiates and picks up noise",
        ],
        answer: 3,
        explain: "High-frequency return current wants to flow directly under its trace. A slot forces a detour, enlarging the current loop, and large loops are efficient magnetic antennas.",
      },
      {
        q: "Roughly what is the maximum stitching-via spacing for good behaviour at 2.4 GHz on FR-4, using the λ/20 rule?",
        options: ["About 3 mm", "About 0.3 mm", "About 30 mm", "About 125 mm"],
        answer: 0,
        explain: "The on-board wavelength is about 60–70 mm, and a twentieth of that is about 3 mm. Designers often use 2–2.5 mm near RF circuits for margin.",
      },
      {
        q: "Why are BLE’s three advertising channels placed at 2402, 2426 and 2480 MHz?",
        options: [
          "They sit in the gaps between the common Wi-Fi channels 1, 6 and 11",
          "Those frequencies need the least power",
          "They are harmonics of a 32 MHz crystal",
          "They are reserved for medical devices",
        ],
        answer: 0,
        explain: "Wi-Fi networks cluster on channels 1, 6 and 11. Putting advertising between them helps devices find each other even in busy Wi-Fi environments.",
      },
      {
        q: "You add a ferrite bead to a radio’s supply line, but noise barely improves. Which is a likely cause?",
        options: [
          "Ferrite beads only work on ground lines",
          "The bead needs to be placed at the antenna",
          "Ferrite beads only block DC",
          "The bead is rated for too little DC current and is saturating",
        ],
        answer: 3,
        explain: "A bead’s high-frequency impedance falls sharply as DC current rises. Check its impedance at your actual load current and add a capacitor to ground after it.",
      },
    ],
    project: {
      title: "Build it: Seal the radio corner",
      brief: "Back to the nRF52832 board with its trace antenna. This time the focus is the quiet zone around the radio: two solid ground pours bound together by stitching vias, a via fence along the antenna feed, nothing running under the crystal where its tiny signals could pick up noise, and an antenna that still has its window. You will treat the ground copper as a shield floor and walls rather than as leftover space.",
      starter: "rf",
      steps: [
        "Place AE1 at the top edge and Lock it, then place U1 below it with its ANT pin facing the antenna.",
        "Place C2, L1 and C1 in a straight row between U1’s ANT pin and AE1 FEED, then route ANT and ANTF on the top layer at the 50 Ω width.",
        "Place Y1 next to U1’s crystal pins on the side away from the antenna, with C3 and C4 beside it.",
        "Route XC1 and XC2 as short as possible on the top layer, then route every other signal around Y1, never underneath it on either layer.",
        "Place C5 and C6 at U1’s VDD pins and route them, then route the power pads J1.",
        "Press Pour GND on the top layer, then again on the bottom layer, so both exist.",
        "Tap the ANTF trace and press Via fence.",
        "Press Stitch vias, then add extra vias by hand around Y1 and along the board edge behind U1 until the count reaches at least 12.",
        "Run Check. Fix any crystal or keep-out messages first, then all remaining errors.",
      ],
      goals: [
        { type: "pour", net: "GND", layer: "top", label: "A GND pour on the top layer" },
        { type: "pour", net: "GND", layer: "bottom", label: "A GND pour on the bottom layer" },
        { type: "stitching", net: "GND", minVias: 12, label: "At least 12 GND stitching vias" },
        { type: "viaFence", net: "ANTF", maxSpacing: 2.5, label: "A via fence along ANTF, vias no more than 2.5 mm apart" },
        { type: "noCopperUnder", ref: "Y1", label: "No other-net traces under the crystal" },
        { type: "antennaClear", label: "Nothing sits inside the antenna keep-out" },
        { type: "drc", level: "error", label: "The design check reports no errors" },
      ],
      hints: [
        "If a trace must pass Y1, send it around the far side of U1 instead; the extra millimetres cost nothing.",
        "Tapping GND highlights the whole net, which makes isolated islands of pour easy to spot.",
        "Stitching vias placed right beside the crystal’s ground pads give its tiny currents a short way home.",
        "Use the wavelength tool’s stitching spacing value as a check on your hand-placed vias.",
      ],
      reflection: "None of the vias you added carry a signal, yet they may matter more to the radio than some of the traces. Describe in your own words what they do for return currents and for the antenna.",
    },
    reference: ["pcb-shielding", "pcb-emi-emc", "pcb-ground-planes-return-paths", "pcb-crosstalk", "rf-coexistence", "pcb-clocks-crystals"],
  },

  // ───────────────────────────── Module 12 ─────────────────────────────
  {
    id: "m12-power-esd-and-the-outside-world",
    num: 12,
    title: "Power, ESD and the outside world",
    level: "RF & wireless",
    minutes: 40,
    summary: "A radio is only as good as the power it is fed and the connector it trusts. Lay out batteries, regulators and decoupling so transmit bursts stay clean, and protect every connector from static.",
    objectives: [
      "Size power traces for the bursty currents of a wireless microcontroller",
      "Place a battery, regulator and decoupling capacitors so the radio supply stays quiet",
      "Identify the hot loop in a switching regulator and keep it small",
      "Place TVS and ESD protection where it can actually protect",
      "Wire a USB-C receptacle correctly, including the CC resistors and shell",
    ],
    lessons: [
      {
        id: "m12-l1",
        title: "Feeding a hungry radio",
        sections: [
          {
            h: "Bursty current",
            p: "A wireless microcontroller sleeps most of the time, then wakes and shouts. An ESP32-S3 transmitting Wi-Fi can draw peaks of around 300–350 mA for milliseconds at a time; a Bluetooth chip such as the nRF52832 draws only 5–15 mA when transmitting, but just as suddenly. The supply has to deliver these bursts without sagging. If the voltage dips below the chip’s brown-out threshold, it resets, and the symptom looks like a software crash that only happens ‘sometimes, near the router’. Every part of the power path adds resistance: the battery’s internal resistance, the protection circuit, traces, connectors and the regulator’s own dropout. Good layout keeps all of those small and puts energy reserves, capacitors, right next to the load.",
          },
          {
            h: "Trace width and copper",
            p: "A trace is a thin, flat wire with real resistance. A 0.25 mm wide, 30 mm long trace in 1 oz copper (35 µm thick) has about 60 mΩ, so a 350 mA burst loses about 20 mV across it, and a thin ground return doubles that. Trace width also sets heating. The IPC-2221 standard relates current, copper weight and allowed temperature rise: on an outer layer of 1 oz copper, about 0.3 mm carries 1 A with a 10 °C rise, and inner layers need roughly twice the width because heat escapes less easily. For battery and USB power, use generous widths, 0.5–1 mm, or short pours, and keep the path short and direct. Width is cheap; a mysterious reset is expensive.",
          },
          {
            h: "Battery and regulator placement",
            p: "Put the battery connector near the regulator and both far from the antenna. Keep the regulator’s input capacitor right at its input pin and its output capacitor right at its output pin, sharing a solid ground. Watch the dropout. A low-dropout regulator such as the AP2112K-3.3 needs its input about 0.25 V above 3.3 V at full load, so a lithium cell sagging to 3.5 V under a transmit burst can push it out of regulation. Design the power budget with the bursts, not the average, and check how low the battery can fall before the product should shut down. The battery and charger tools help you estimate both run time and that cut-off point.",
          },
        ],
        keyIdeas: [
          "Wireless chips draw short, large current bursts; a supply that sags causes brown-out resets.",
          "On 1 oz outer copper, about 0.3 mm carries 1 A with a 10 °C rise; inner layers need roughly twice the width.",
          "Power traces should be wide and short because their resistance drops voltage on every burst.",
          "LDO dropout plus battery sag under load decides when a battery-powered radio stops working.",
        ],
        widget: "tracewidth",
        widgetIntro: "Find the width needed for 0.35 A and for 1 A on 1 oz outer copper with a 10 °C rise. Then switch to an inner layer and see how much wider the same current needs to be.",
      },
      {
        id: "m12-l2",
        title: "Quiet supplies: decoupling and hot loops",
        sections: [
          {
            h: "Capacitors as local reservoirs",
            p: "When a chip suddenly demands current, the power has to come from somewhere fast. The regulator is centimetres away and responds in microseconds; the chip wants the charge in nanoseconds. Decoupling capacitors are local reservoirs placed right at the supply pins. A typical pattern is a bulk capacitor of 10–22 µF that covers the slower, larger bursts, plus a 100 nF capacitor right at each supply pin for the fast edges. The reservoir is only useful if the pipe to it is short: every millimetre of trace between capacitor and pin adds about 1 nH of inductance, and inductance resists fast changes in current. Put the small capacitor closest, with its ground pad dropping straight to the plane through its own via.",
          },
          {
            h: "Hot loops in switching regulators",
            p: "A switching regulator chops current on and off hundreds of thousands to millions of times a second. Somewhere in its circuit there is a loop whose current switches abruptly between paths: usually the input capacitor, the switching transistor and the diode or second transistor. That is the hot loop. Its current edges are so fast that even a few nanohenries of loop inductance produce voltage spikes and radiate broadband noise. Keep the hot loop as small as physically possible, with the input capacitor hugging the chip and the return path on the top layer or immediately below. The nRF52832’s built-in DC/DC converter has the same need: its inductor and capacitors must sit right at its pins.",
          },
          {
            h: "Keeping the radio supply quiet",
            p: "Radio chips are sensitive to noise on their supply because ripple can modulate the transmitter and drown weak received signals. Treat the radio supply as a separate branch: run it from the regulator to the radio’s pins directly, rather than daisy-chaining it past a switching converter, motor driver or LED. Where noise is unavoidable, add a ferrite bead and a capacitor to make a small filter, or feed the radio from a low-noise LDO after a switcher. Keep the ground under the radio solid and connected to the rest of the ground in many places through stitching vias, so noisy return currents spread out instead of flowing through the radio’s patch of plane.",
          },
        ],
        keyIdeas: [
          "Decoupling capacitors are local charge reservoirs; small ones go closest to the pin.",
          "Each millimetre between capacitor and pin adds roughly 1 nH, reducing its benefit at high frequency.",
          "The hot loop of a switching regulator must be as small as possible.",
          "Feed the radio from its own clean branch, filtered if needed, over solid stitched ground.",
        ],
        widget: "decap",
        widgetIntro: "Design a bank for a 3.3 V radio module with 350 mA bursts. Compare a single 22 µF capacitor with 22 µF plus 100 nF and notice where on the frequency axis each one helps.",
      },
      {
        id: "m12-l3",
        title: "ESD, connectors and USB-C",
        sections: [
          {
            h: "Lightning in miniature",
            p: "Walk across a carpet and you can charge yourself to several thousand volts. Touch a USB connector and that charge dumps into the device in about a nanosecond, with a peak current of tens of amps. This is electrostatic discharge, ESD, and the standard test, IEC 61000-4-2, zaps products with 8 kV by contact and 15 kV through the air. Chip pins have tiny internal protection good for perhaps 2 kV in a factory, not for real users. Without help, a discharge can kill a pin outright or, worse, damage it slightly so it fails weeks later. Every connector a person can touch, and every button with exposed metal, is an entry point that needs a plan.",
          },
          {
            h: "Placing TVS and ESD diodes",
            p: "A TVS or ESD protection diode sits quietly until the voltage on a line exceeds a threshold, then conducts hard and dumps the surge to ground. Its location is everything. Put it right at the connector, so the surge meets it before it meets anything else, and route the signal through the protector’s pads on its way inward rather than branching to it. Give the protector’s ground pad a short, wide path straight to the ground plane through one or more vias; a few millimetres of thin trace adds enough inductance to let a nanosecond spike slip past. Parts like the USBLC6-2SC6 protect both USB data lines and VBUS in one small package, designed to sit between connector and chip.",
          },
          {
            h: "USB-C done right",
            p: "A USB-C receptacle on a device that only wants power needs two 5.1 kΩ resistors, one from CC1 to ground and one from CC2 to ground. They tell the charger it is safe to turn on 5 V. A very common mistake is to share one resistor between both pins; many chargers then supply nothing. Put a bulk capacitor on VBUS near the connector, route VBUS and ground wide, and route the D+ and D− data lines as a tight pair at about 90 Ω differential, matched in length. Connect the metal shell to ground through the mounting tabs. Remember the shell is a lump of steel: keep the connector away from the antenna end of the board.",
          },
          {
            h: "Charging on board",
            p: "Many wireless gadgets charge their own lithium cell from USB. A linear charger such as the TP4054 is simple and small: one resistor on its PROG pin sets the charge current, up to about 500 mA. It works by burning the difference between 5 V and the battery voltage as heat, so at 500 mA with a 3.7 V cell it dissipates about 0.65 W, enough to make a SOT-23 package hot. Give it copper to spread heat, keep it away from temperature-sensitive sensors, and place it between the USB connector and the battery pads so the high-current path is short. The charger tool sizes the PROG resistor and estimates charge time and heat.",
          },
        ],
        keyIdeas: [
          "ESD pulses are kilovolts and tens of amps for nanoseconds; chip pins cannot survive them alone.",
          "Place TVS and ESD parts at the connector, route signals through them and give them a short path to ground.",
          "USB-C sinks need separate 5.1 kΩ resistors on CC1 and CC2; sharing one is a classic mistake.",
          "Linear chargers turn the voltage difference into heat; give them copper and keep them away from sensors.",
        ],
        widget: "charger",
        widgetIntro: "Set a 500 mA charge current for a 1000 mAh cell and note the PROG resistor and the heat in the charger. Then drop to 250 mA and compare charge time against temperature rise.",
      },
    ],
    quiz: [
      {
        q: "An ESP32-S3 product resets only when it transmits Wi-Fi far from the router. What is the most likely layout cause?",
        options: [
          "The antenna keep-out is too large",
          "The supply sags during transmit bursts because of thin traces, distant capacitors or LDO dropout",
          "The crystal frequency is wrong",
          "The silkscreen is too close to the pads",
        ],
        answer: 1,
        explain: "Transmitting at higher power far from the router draws bigger current bursts. Thin traces, capacitors too far away or a regulator near dropout let the voltage dip below the brown-out threshold.",
      },
      {
        q: "Where should a USB ESD protection chip be placed?",
        options: [
          "Next to the microcontroller, as far from the connector as possible",
          "Anywhere on the bottom layer",
          "Right at the connector, with the data lines passing through its pads and a short path to ground",
          "Next to the antenna",
        ],
        answer: 2,
        explain: "The surge must meet the protector before anything else. Long or thin paths add inductance that lets fast spikes bypass the protector.",
      },
      {
        q: "A USB-C power-only board uses one 5.1 kΩ resistor connected to both CC1 and CC2. What is likely to happen?",
        options: [
          "It works perfectly with every charger",
          "Many USB-C chargers will refuse to supply 5 V",
          "The board receives 20 V",
          "The data lines stop working but power is fine",
        ],
        answer: 1,
        explain: "Each CC pin needs its own 5.1 kΩ pull-down. Tying them together can confuse the source’s cable detection, and many chargers then keep VBUS off.",
      },
      {
        q: "What is the hot loop of a switching regulator?",
        options: [
          "The path from the battery to the charger",
          "Any trace that gets warm",
          "The loop whose current switches abruptly, usually through the input capacitor and switching transistors",
          "The ground return of the antenna",
        ],
        answer: 2,
        explain: "The hot loop carries sharply switching current. Its inductance creates voltage spikes and radiates, so it must be kept as small as possible.",
      },
      {
        q: "On 1 oz outer-layer copper, roughly what width carries 1 A with a 10 °C rise according to IPC-2221?",
        options: ["About 0.3 mm", "About 0.05 mm", "About 3 mm", "About 10 mm"],
        answer: 0,
        explain: "About 0.3 mm is the usual figure. Inner layers need roughly twice that, and wider traces also reduce voltage drop, which matters for bursty radio loads.",
      },
    ],
    project: {
      title: "Build it: A power path that does not flinch",
      brief: "This starter is the power section of a wireless gadget: USB-C input J1 with its CC resistors, an input capacitor, a Schottky diode and P-MOSFET that switch between USB and battery, battery pads J2 and an AP2112K 3.3 V regulator U1 with its capacitors. It must deliver about 300 mA of radio bursts without sagging. Lay it out with wide, short power paths, capacitors hugging their parts and a solid ground.",
      starter: "power",
      steps: [
        "Place J1 on the left edge, then R1 and R2 right beside its CC pins and C1 beside its VBUS pins.",
        "Place D1 and Q1 next to J1, and J2 near Q1 so the battery path is short.",
        "Place U1 to the right of Q1, with C2 at its IN pin and C3 and C4 at its OUT pin; put C4 (100 nF) closest.",
        "Place R3 near Q1’s gate and J3 on the right edge.",
        "Set the trace width to 0.8 mm and route VBUS from J1 to C1, D1, R3 and Q1’s gate.",
        "Keep 0.8 mm and route VSYS from D1 and Q1 to C2 and U1, and BAT from J2 to Q1.",
        "Set 0.5 mm and route 3V3 from U1 to C3, C4 and J3; set 0.25 mm and route CC1 and CC2.",
        "Press Pour GND on both layers, then Stitch vias. Route any GND pads left unconnected with a short trace and a via.",
        "Tap VBUS and VSYS to check every segment is 0.6 mm or wider, then run Check and fix all errors.",
      ],
      goals: [
        { type: "traceWidth", net: "VBUS", min: 0.6, label: "Every VBUS trace is at least 0.6 mm wide" },
        { type: "traceWidth", net: "VSYS", min: 0.6, label: "Every VSYS trace is at least 0.6 mm wide" },
        { type: "near", a: "C1", b: "J1", max: 5, label: "C1 sits within 5 mm of the USB connector" },
        { type: "near", a: "C2", b: "U1", max: 4, label: "The input capacitor C2 sits within 4 mm of U1" },
        { type: "near", a: "C4", b: "U1", max: 4, label: "The 100 nF capacitor C4 sits within 4 mm of U1" },
        { type: "pour", net: "GND", layer: "any", label: "A GND pour covers the board" },
        { type: "drc", level: "error", label: "The design check reports no errors" },
      ],
      hints: [
        "Wide traces do not fit between small pads easily; neck down to the pad width for the last fraction of a millimetre only.",
        "R3 and Q1’s gate are on the VBUS net too, so their short traces must also be 0.6 mm or wider to meet the goal, even though they carry almost no current.",
        "If the pour cannot reach the regulator’s ground pin, add a via right beside it to the bottom pour.",
        "The power and battery tools can tell you how much margin the regulator has at the end of the battery’s life.",
      ],
      reflection: "This board has no ESD protection on the USB connector. Using what you learned, describe where a protection chip would go and how you would route through it. The usb starter, with its USBLC6-2SC6, is a good place to try it.",
    },
    reference: ["pcb-power-layout", "pcb-esd-connectors", "pcb-decoupling-layout", "pcb-trace-width-current", "usb-c-connector", "usb-esd-protection"],
  },

  // ───────────────────────────── Module 13 ─────────────────────────────
  {
    id: "m13-manufacturing",
    num: 13,
    title: "From layout to a real board",
    level: "Production",
    minutes: 35,
    summary: "Design for the factory, prepare the files a fab and assembly house need, check them before paying, and bring your first board to life safely.",
    objectives: [
      "Apply common two-layer fabrication minimums for traces, drills, annular rings and edge clearance",
      "Use solder mask, paste and silkscreen correctly",
      "Name the files in a fabrication and assembly order and what each one contains",
      "Check Gerbers, BOM and pick-and-place data before ordering",
      "Follow a safe bring-up sequence for a first prototype",
    ],
    lessons: [
      {
        id: "m13-l1",
        title: "Designing for the factory",
        sections: [
          {
            h: "How a board is made",
            p: "A circuit board starts as a sheet of glass-fibre FR-4 with copper foil bonded to both sides. The factory prints your copper pattern onto it with a light-sensitive film, etches away the unwanted copper, drills every hole, then plates copper through the holes to connect the layers. Next comes solder mask, the coloured coating that covers everything except pads, then silkscreen, the printed labels. Finally the pads get a finish such as tin (HASL) or gold (ENIG), and the panel is cut into boards. Each step has a tolerance: drills wander, etching undercuts narrow traces, mask shifts slightly. Design rules exist so your design survives these small imperfections every time, not just on a good day.",
          },
          {
            h: "Fab minimums",
            p: "Fabs publish the smallest features they can build reliably. For a standard JLCPCB two-layer board, typical limits are 0.127 mm trace width and 0.127 mm spacing, a smallest drill of 0.3 mm, and an annular ring, the copper collar around a hole, of at least about 0.13 mm, so a 0.3 mm via needs a pad around 0.6 mm across. Copper should stay at least 0.3 mm from the board edge so the cutter does not expose or tear it. Minimums are not targets. Use wider traces and spacing wherever you have room, 0.2–0.25 mm for signals, and keep the tightest rules for the few places that truly need them. The PCB designer’s fab preset loads these numbers into the design check for you.",
          },
          {
            h: "Solder mask, paste and silkscreen",
            p: "Solder mask openings are usually a little larger than the pads. Between closely spaced pads, such as on a QFN chip, the thin strip of mask left between openings, the mask dam, must be at least about 0.1 mm, or the fab removes it and solder can bridge pins. Solder paste is applied through a stencil made from the paste layer, normally only on surface-mount pads; big thermal pads get a pattern of smaller windows so the part does not float. Silkscreen should mark every reference, pin 1 and the polarity of diodes, LEDs and capacitors, with text at least about 1 mm tall and lines at least 0.15 mm thick. Never print silkscreen over pads.",
          },
        ],
        keyIdeas: [
          "Boards are made by etching, drilling, plating, masking and printing, each with its own tolerance.",
          "Typical JLCPCB two-layer minimums are 0.127 mm trace and space, 0.3 mm drill and about 0.13 mm annular ring.",
          "Keep copper at least 0.3 mm from the board edge and use the minimums only where needed.",
          "Mask dams of at least 0.1 mm prevent solder bridges; silkscreen marks polarity and never covers pads.",
        ],
        widget: null,
        widgetIntro: "",
      },
      {
        id: "m13-l2",
        title: "The files: Gerbers, drill, BOM and CPL",
        sections: [
          {
            h: "Gerbers and drill files",
            p: "A fab does not read your design; it reads pictures. Gerber files are a standard format where each file is a precise drawing of one layer: top copper, bottom copper, top and bottom solder mask, top and bottom silkscreen, top paste and the board outline. A separate drill file, in the Excellon format, lists every hole’s position and size and whether it is plated. Together they describe the bare board exactly. Common mistakes are a missing outline, an outline drawn as overlapping fragments rather than one closed shape, or a drill file in different units from the Gerbers. The PCB designer’s Export builds all of these in one zip, named the way JLCPCB expects.",
          },
          {
            h: "BOM and CPL for assembly",
            p: "If the factory also solders the parts, it needs two more files. The bill of materials, BOM, lists every part: its reference designators, value, footprint and a supplier part number, for JLCPCB an LCSC number. The component placement list, CPL or pick-and-place file, gives each part’s reference, X and Y position, rotation and side. JLCPCB divides parts into basic ones, already loaded on their machines, and extended ones, which add a loading fee per unique part, so choosing basic resistors and capacitors keeps small orders cheap. Modules, connectors and switches are often extended or must be hand-soldered. Make sure every part in the BOM has a footprint and every footprint on the board has a BOM line.",
          },
          {
            h: "Check before you pay",
            p: "After uploading, the fab shows a rendered preview of the board and, for assembly, each part drawn over its footprint. Look at every polarised part. Rotation conventions differ between design tools and parts libraries, so a diode, LED, chip or connector may appear turned 90° or 180°; fix it in the order page or in the CPL before confirming. Check that the outline is right, that the antenna keep-out really has no copper on either layer, that the board size matches what you intended, and that the layer count and thickness are correct. A mistake caught here costs a minute. The same mistake found after manufacture costs a week and a new order.",
          },
        ],
        keyIdeas: [
          "Gerbers are one picture per layer; the Excellon drill file lists every hole.",
          "The BOM lists parts with supplier numbers; the CPL gives each part’s position, rotation and side.",
          "Basic parts are cheaper to assemble than extended parts at JLCPCB.",
          "Always check the rendered preview, especially rotations of polarised parts, before paying.",
        ],
        widget: null,
        widgetIntro: "",
      },
      {
        id: "m13-l3",
        title: "Bring-up: the first board comes alive",
        sections: [
          {
            h: "Look before you power",
            p: "When the boards arrive, resist plugging one in. First look at it under good light or a magnifier: are all the parts present, the right way round, with no solder bridges between fine pins? Then take a multimeter and measure the resistance from each supply rail to ground. A few kilohms or more is normal; close to zero ohms means a short, and powering it would only cook something. Check that the battery connector’s polarity matches your battery’s plug, because several common lithium cells use the same connector with opposite wiring. These checks take five minutes and save boards, parts and morale.",
          },
          {
            h: "Power it gently",
            p: "Use a bench power supply with a current limit if you have one. Set it to the battery voltage, for example 3.7 V, with the limit at around 100 mA, and connect it where the battery would go. Watch the current: a healthy idle board draws a little and settles. A current that slams into the limit means something is wrong; switch off and investigate. Measure the 3.3 V rail at the regulator output and at the radio’s supply pin, then raise the limit to cover transmit bursts. Only then try USB power and the charger. This order lets you find one problem at a time instead of all of them at once.",
          },
          {
            h: "Program, then test the radio",
            p: "Load a simple test program first: blink the LED, print a message over USB or the debug port, read each sensor’s ID register. Then test the radio. Compare your board with a known-good development kit placed in the same spot: the received signal strength, RSSI, shown by a phone app at a fixed distance. A difference of a few decibels is normal. A gap of 10 dB or more points to an antenna or matching problem: something in the keep-out, a missing ground connection, or a match that needs tuning. Repeat the test with the board inside its enclosure and with the battery fitted, in several orientations, and keep a written log of every measurement and change.",
          },
        ],
        keyIdeas: [
          "Inspect and measure rail-to-ground resistance before applying any power.",
          "Bring a board up from a current-limited supply, one section at a time.",
          "Test firmware basics before the radio, then compare RSSI against a known-good kit.",
          "A 10 dB or larger RSSI gap usually means an antenna, ground or matching problem; log everything.",
        ],
        widget: null,
        widgetIntro: "",
      },
    ],
    quiz: [
      {
        q: "What is the annular ring of a via?",
        options: [
          "The solder mask around a pad",
          "A ring of vias around a shield",
          "The plating inside the hole",
          "The copper collar left around the drilled hole",
        ],
        answer: 3,
        explain: "The annular ring is the copper pad material around the hole. Drills wander slightly, so a ring of at least about 0.13 mm makes sure the hole never breaks out of its pad.",
      },
      {
        q: "Which file tells an assembly house where each part goes and how it is rotated?",
        options: ["The drill file", "The BOM", "The silkscreen Gerber", "The CPL (pick-and-place) file"],
        answer: 3,
        explain: "The CPL lists reference, X, Y, rotation and side. The BOM says what each part is; the drill file lists holes.",
      },
      {
        q: "The fab preview shows an LED rotated 180° from its footprint. What should you do?",
        options: [
          "Ignore it; previews are often wrong",
          "Correct the rotation before ordering, because rotation conventions differ between tools",
          "Remove the LED from the order",
          "Change the board thickness",
        ],
        answer: 1,
        explain: "Rotation offsets between design tools and part libraries are common. A reversed polarised part will not work, so fix it in the order or the CPL before paying.",
      },
      {
        q: "Before first power-up you measure almost 0 Ω between the 3.3 V rail and ground. What does this mean?",
        options: [
          "The board is perfect",
          "The regulator is already working",
          "There is a short circuit that must be found before applying power",
          "The multimeter needs calibrating",
        ],
        answer: 2,
        explain: "A near-zero reading means a short, such as a solder bridge or a reversed part. Powering it would overheat something. Find and fix it first.",
      },
      {
        q: "Your board’s RSSI is 12 dB worse than a development kit at the same spot. What is the most likely area to investigate?",
        options: [
          "The antenna: keep-out, ground connection and matching network",
          "The silkscreen font",
          "The BOM order",
          "The LED current",
        ],
        answer: 0,
        explain: "A few decibels of difference is normal, but 10 dB or more points to the antenna system: copper in the keep-out, poor ground, metal nearby or a mismatch.",
      },
    ],
    project: {
      title: "Build it: Ready for the factory",
      brief: "A small battery-powered LED board: battery pads J1, push button SW1, resistor R1 and LED D1 on a 25 × 15 mm board. The circuit is simple on purpose. The task is to make it manufacturable: tidy placement, routed connections, a ground pour, a design check with no errors and no warnings under the JLCPCB preset, a board no bigger than 25 × 15 mm, and an exported fab zip.",
      starter: "led",
      steps: [
        "Open the Board panel and confirm 2 layers, 1.6 mm thickness, 1 oz copper and the JLCPCB standard 2-layer fab preset.",
        "Check the board size is 25 × 15 mm or smaller.",
        "Place J1 at one short edge, SW1 near the opposite edge where a finger can reach it, and R1 and D1 between them.",
        "Keep every part at least 0.5 mm from the board edge; use Measure to check.",
        "Route BAT from J1 to SW1, SW_OUT from SW1 to R1, and LED_A from R1 to D1 at 0.3 mm width.",
        "Press Pour GND on the bottom layer and add a via from D1’s cathode pad and J1’s BT− pad down to it if the pour does not reach them on top.",
        "Run Check and fix every error and warning, including copper too close to the edge or any clearance problem.",
        "Tap D1 and confirm its orientation matches the polarity you intend, then lock all parts.",
        "Press Export and save the zip of Gerbers, drill, BOM and CPL.",
      ],
      goals: [
        { type: "routed", label: "Every connection is routed" },
        { type: "pour", net: "GND", layer: "any", label: "A GND pour exists" },
        { type: "drc", level: "warn", label: "No DRC errors or warnings" },
        { type: "boardSize", maxW: 25, maxH: 15, label: "The board is no larger than 25 × 15 mm" },
        { type: "exported", label: "The fab zip has been exported" },
      ],
      hints: [
        "Edge-clearance warnings usually come from the pour; the designer keeps pours back from the edge, but a trace dragged close will trigger it.",
        "If the button’s pads crowd the edge, rotate it 90° rather than enlarging the board.",
        "A warning is the design check asking a question; decide whether to fix it, do not just ignore it.",
        "Open the exported zip’s file list and match each file to what you learned in this module.",
      ],
      reflection: "Write the first three checks you would make when this board arrives from the factory, in order, and what each one would catch.",
    },
    reference: ["pcb-dfm-fab", "pcb-design-review", "pcb-anatomy-stackup", "pcb-vias"],
  },

  // ───────────────────────────── Module 14 ─────────────────────────────
  {
    id: "m14-capstone",
    num: 14,
    title: "Capstone: a complete wireless sensor tag",
    level: "Production",
    minutes: 90,
    summary: "Put everything together: lay out a USB-charged, battery-powered ESP32-S3 tag with an IMU and a magnetometer, from first placement to exported fab files, using the whole layout flow you have learned.",
    objectives: [
      "Plan a placement order that starts from mechanical and RF constraints",
      "Lay out a complete power chain from USB-C through charger and battery to a 3.3 V regulator",
      "Position motion and magnetic sensors where they give honest readings",
      "Route a USB data pair, stitch the ground and keep the antenna clear",
      "Check, export and review a design ready for fabrication and assembly",
    ],
    lessons: [
      {
        id: "m14-l1",
        title: "The layout flow, start to finish",
        sections: [
          {
            h: "Place in the right order",
            p: "Experienced designers do not start by dragging parts at random. They place in order of how little freedom each part has. First come the things fixed by the outside world: the board outline, mounting holes, the USB connector where the cable will plug in, buttons where fingers reach, the LED where eyes look. Next comes the antenna, because it must sit at an edge with open space in front. Then the main chip that drives it, then the power chain, then sensors, and finally the small passives that cluster around everything else. At each stage, lock the parts you are happy with. This order means the hardest constraints are solved while the board is still empty, rather than squeezed in at the end.",
          },
          {
            h: "Power and ground",
            p: "Follow the energy. Current arrives at the USB-C connector, passes the ESD protector right behind it and splits two ways: into the charger that fills the battery, and through the power-path diode into the system rail. When USB is unplugged, the P-MOSFET hands the system rail over to the battery. The system rail feeds the 3.3 V regulator, which feeds the radio module and sensors. Lay these parts out in that same order, in a compact chain away from the antenna, with wide traces for the high-current links and each capacitor at its pin. Then pour ground on both layers, stitch the pours together generously and check that no part of the ground has become an island cut off by a trace.",
          },
          {
            h: "The radio corner",
            p: "With an ESP32-S3-WROOM-1 module, the radio itself is solved: the chip, crystal, matching network and printed antenna are already designed, shielded and certified. Your job is to avoid ruining it. Put the antenna end at the middle of an edge, leave the full keep-out empty on both layers, give the module a solid ground pad and plenty of ground vias, and keep the battery, USB shell and buttons away from the antenna end. Check the power budget too: Wi-Fi bursts of around 350 mA must come through the regulator without sagging, and the regulator needs a supply above about 3.55 V to keep 3.3 V steady at that load. The power tool tells you how long the battery lasts with your chosen radio settings.",
          },
        ],
        keyIdeas: [
          "Place parts in order of how constrained they are: mechanical, antenna, main chip, power, sensors, passives.",
          "Lay out the power chain in the order energy flows: USB-C, ESD, charger and power path, battery, regulator, loads.",
          "Pour ground on both layers, stitch it and remove islands before final routing.",
          "A certified module solves the radio; layout must protect its antenna and feed it clean power.",
        ],
        widget: "power",
        widgetIntro: "Build the tag’s budget: ESP32-S3 with Wi-Fi bursts, IMU, magnetometer and LED. Change how often the radio transmits and see how strongly it dominates battery life compared with the sensors.",
      },
      {
        id: "m14-l2",
        title: "Sensors that tell the truth",
        sections: [
          {
            h: "The IMU: steady and central",
            p: "An inertial measurement unit, here the LSM6DS3, measures acceleration and rotation with microscopic moving structures inside the chip. It is sensitive to the board as well as the motion: if the board bends when a button is pressed or a cable is plugged in, the IMU feels it. Place it on a solid area of the board, away from connectors, buttons and mounting screws, and preferably near the middle where vibration and flexing are smallest. Align it squarely with the board edges so its axes match the product’s axes. It also slightly dislikes heat, which shifts its readings, so keep it away from the charger and regulator, the two parts that warm up most.",
          },
          {
            h: "The magnetometer: away from magnets and currents",
            p: "A magnetometer, here the QMC5883P, measures the Earth’s magnetic field to act as a compass. That field is weak, about 25–65 microtesla. A current flowing in a trace makes its own magnetic field: 1 A at 10 mm produces about 20 µT, as much as the Earth itself. Steel battery cans, USB connector shells, speaker magnets, screws and inductors also bend or add to the field. So put the magnetometer as far as possible from the battery, the charger path, the USB connector and any inductor, ideally 15 mm or more. Route high-current traces with their return running right alongside or underneath, so their fields largely cancel, and never run them past the magnetometer.",
          },
          {
            h: "Wiring the I²C bus",
            p: "Both sensors talk to the ESP32-S3 over I²C, a two-wire bus with a data line, SDA, and a clock line, SCL. The lines are pulled up to 3.3 V by resistors and pulled down by whichever chip is talking. I²C is slow by radio standards, but its edges still carry harmonics, so keep the two traces short, route them together over solid ground and keep them away from the antenna end. Give each sensor its own 100 nF decoupling capacitor at its supply pin. Because the sensors share the bus, place them so a single short run reaches both, rather than a long branch to each, and make sure each has a different address so they do not answer at the same time.",
          },
        ],
        keyIdeas: [
          "Place the IMU on a stiff, central area away from buttons, connectors and heat sources.",
          "The Earth’s field is only 25–65 µT; 1 A at 10 mm makes about 20 µT, so keep the magnetometer away from current and metal.",
          "Route high-current traces with their return alongside so their magnetic fields cancel.",
          "Keep I²C lines short, together and away from the antenna, with a 100 nF capacitor at each sensor.",
        ],
        widget: null,
        widgetIntro: "",
      },
      {
        id: "m14-l3",
        title: "Checking, exporting and what comes next",
        sections: [
          {
            h: "The final check",
            p: "Before exporting, walk through the board as a reviewer would. Is the antenna at the edge with an empty keep-out on both layers? Is the USB data pair routed together, matched in length and free of vias where possible? Does every chip have its decoupling at its pins? Is the ESD protector right behind the connector? Are the magnetometer and IMU away from the battery, charger and USB shell? Is ground poured on both layers and stitched, with no islands? Then run the design check, fix every error and read every warning. A warning is a question from the tool; answer it deliberately, either by fixing it or by knowing exactly why it is acceptable.",
          },
          {
            h: "Export and review",
            p: "Export the fab zip and open it in the fab’s online viewer. Look at each layer as the factory will see it. Confirm the board size, layer count and thickness, check that the outline is one closed shape, and look again at the antenna area on the bottom copper to make sure nothing crept in. For assembly, compare the BOM against the schematic, choose basic parts where you can, and inspect the rendered placement of every polarised or multi-pin part: the module, the regulator, the charger, the ESD chip, both sensors, the diodes and the LED. Decide which parts the factory places and which you will solder by hand, such as the battery connector.",
          },
          {
            h: "From board to product",
            p: "A working prototype is the beginning, not the end. Bring it up carefully, as in the previous module, measure the radio against a development kit, and log the results. Using a pre-certified module like the ESP32-S3-WROOM-1 means the radio has already passed the hardest regulatory tests, but the finished product usually still needs its own checks for unintentional emissions, and you must follow the module maker’s layout and labelling rules to inherit its certification. Plan a second revision from the start: tests will reveal something, perhaps a match to tune, a part to move or a connector to rotate. Good designers expect it and leave room for it.",
          },
        ],
        keyIdeas: [
          "Review the board against a checklist before running the final design check.",
          "Inspect the exported files in the fab viewer, especially the antenna area and part rotations.",
          "A certified module simplifies approvals, but the product must follow its layout rules and may still need emissions tests.",
          "Expect a second revision and plan bring-up tests that will tell you what to change.",
        ],
        widget: "rf",
        widgetIntro: "Estimate the tag’s range to a phone using your antenna’s likely efficiency inside a plastic case and in a pocket. Compare the result with how far you actually need it to reach.",
      },
    ],
    quiz: [
      {
        q: "Which parts should you normally place first on a new wireless board?",
        options: [
          "The small resistors and capacitors",
          "Parts fixed by the outside world and the antenna: connector, buttons, LED and the module’s antenna edge",
          "The sensors, because they are most sensitive",
          "Whatever Auto-place puts in the middle",
        ],
        answer: 1,
        explain: "Mechanical and RF constraints leave the least freedom, so solve them while the board is empty. Passives are placed last because they follow the chips they serve.",
      },
      {
        q: "A trace carries 1 A past a magnetometer 10 mm away. Roughly how does its field compare with the Earth’s?",
        options: [
          "It is about 20 µT, comparable with the Earth’s 25–65 µT",
          "It is a millionth of the Earth’s field",
          "It is a thousand times stronger",
          "Currents in traces make no magnetic field",
        ],
        answer: 0,
        explain: "B = µ0 I ÷ 2πr gives about 20 µT for 1 A at 10 mm, which is similar to the Earth’s field, enough to ruin a compass reading.",
      },
      {
        q: "Why should the IMU be kept away from the charger and regulator?",
        options: [
          "They emit radio waves at the IMU’s frequency",
          "They share the same I²C address",
          "The IMU drains them",
          "They warm up, and temperature shifts the IMU’s readings",
        ],
        answer: 3,
        explain: "Charger and regulator dissipate heat. IMU offsets drift with temperature, so a stable, cool spot gives more accurate readings.",
      },
      {
        q: "On the ESP32-S3 tag, where should the USB ESD protector U3 sit?",
        options: [
          "Next to the antenna",
          "Under the battery",
          "Directly behind the USB-C connector, between it and the module",
          "Next to the magnetometer",
        ],
        answer: 2,
        explain: "The surge must meet the protector first. Placing it right behind J1 keeps the unprotected stretch of trace as short as possible.",
      },
      {
        q: "Using a pre-certified radio module means:",
        options: [
          "The finished product needs no testing at all",
          "You can put copper under the antenna",
          "The radio has passed key regulatory tests, provided you follow the module’s layout rules, but the product may still need emissions checks",
          "You do not need a ground plane",
        ],
        answer: 2,
        explain: "Modular certification covers the radio when integrated as the maker specifies. The rest of the product can still emit noise and usually needs its own checks.",
      },
    ],
    project: {
      title: "Build it: The ESP32-S3 sensor tag",
      brief: "This is the full tag: ESP32-S3 module U1, TP4054 charger U2, USBLC6-2SC6 ESD protector U3, QMC5883P magnetometer U4, AP2112K regulator U5, LSM6DS3 IMU U8, USB-C connector J1, battery pads J3, power-path diode D1 and P-MOSFET Q1, BOOT, user and RESET buttons SW1–SW3 and a status LED D2, on a 32 × 40 mm board. Lay it out from scratch, check it and export it ready to order.",
      starter: "esp32-tag",
      steps: [
        "Open the Board panel and confirm 32 × 40 mm, 2 layers, 1.6 mm, 1 oz and the JLCPCB preset.",
        "Place U1 at the middle of one short edge with its antenna end flush with the edge, check with Measure and Lock it.",
        "Place J1 at the opposite short edge, U3 directly behind it, then U2, D1 and Q1 near J1, and J3 in the corner farthest from the antenna.",
        "Place U5 between the power-path parts and U1, within 15 mm of U1, with its capacitors at its IN and OUT pins.",
        "Place SW1, SW2, SW3 and D2 along the long edges, well clear of the antenna keep-out.",
        "Place U8 near the centre of the board, and U4 on the side of U1 farthest from J3, J1 and the charger.",
        "Use Auto-place for the remaining passives, then drag any decoupling capacitor that lands far from its chip back to its supply pin.",
        "Route USB_DP and USB_DM side by side from J1 through U3 to U1, tap each to compare lengths, and add a small detour to the shorter one if they differ by more than 1 mm.",
        "Route VBUS, VSYS and BAT at 0.6 mm or more, then 3V3 at 0.5 mm, then SDA, SCL, EN and the button nets at 0.25 mm.",
        "Press Pour GND on both layers, then Stitch vias, and add vias along the board edge behind U1 until there are at least 10.",
        "Run Check, fix every error, read every warning and fix those you can.",
        "Press Export to create the fab zip.",
      ],
      goals: [
        { type: "atEdge", ref: "U1", max: 1, label: "U1’s antenna end is within 1 mm of a board edge" },
        { type: "antennaClear", label: "Nothing sits inside the antenna keep-out" },
        { type: "near", a: "U5", b: "U1", max: 15, label: "The 3.3 V regulator U5 is within 15 mm of the module" },
        { type: "pour", net: "GND", layer: "any", label: "A GND pour covers the board" },
        { type: "stitching", net: "GND", minVias: 10, label: "At least 10 GND stitching vias" },
        { type: "lengthMatch", a: "USB_DP", b: "USB_DM", maxDiff: 1, label: "USB_DP and USB_DM lengths match within 1 mm" },
        { type: "routed", label: "Every connection is routed" },
        { type: "drc", level: "error", label: "The design check reports no errors" },
        { type: "exported", label: "The fab zip has been exported" },
      ],
      hints: [
        "If the board feels too crowded, flip small passives such as pull-up resistors to the bottom side, but keep everything out of the antenna keep-out on both sides.",
        "Route the USB pair before anything else crowds the path from J1 to U1; pairs are much easier to route on an empty board.",
        "If the magnetometer ends up near a high-current trace, move the trace, not just the sensor: a current with its return right beside it barely disturbs the field.",
        "Tap GND after pouring to spot islands; one well-placed via usually rescues them.",
        "Full-speed USB at 12 Mbps is forgiving, but matching the pair is a good habit that pays off on faster designs.",
      ],
      reflection: "Compare your finished board with the first placement you imagined. Which decision did you change most, and why? Stretch challenge: open the ble-tag starter, the nRF52832 version of this tag, and lay it out too. It adds a trace antenna AE1 with its own matching network L3, C12 and C16, a 32 MHz and a 32.768 kHz crystal, and DC/DC inductors L1 and L2 that must hug the chip while staying far from the magnetometer U4.",
    },
    reference: ["pcb-placement-strategy", "pcb-design-review", "esp32-s3-module", "magnetometer", "accelerometer-imu", "rf-modules-certification"],
  },
];
