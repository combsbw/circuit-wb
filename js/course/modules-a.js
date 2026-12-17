// PCB & RF course — modules 1–7 (foundations and core layout).
// Data only. Plain-text strings (no HTML/markdown); goal types and widget ids follow the shared course spec.
export const COURSE_A = [
  // ───────────────────────────────────────────────────────────── Module 1
  {
    id: "m01-pcb-anatomy",
    num: 1,
    title: "What a PCB is made of",
    level: "Foundations",
    minutes: 35,
    summary: "Peel a circuit board apart layer by layer: glass-fibre core, copper, solder mask, silkscreen and the plated holes that join it all. Then design, check and export your very first board.",
    objectives: [
      "Name the layers of a two- and four-layer board and say what each one does",
      "Explain what a via is and why it costs a little resistance and inductance",
      "Convert between millimetres and mils and read common part-size codes",
      "Describe how a board is manufactured and why that creates minimum trace, space and drill sizes",
      "Place, route, check and export a complete small board"
    ],
    lessons: [
      {
        id: "m01-l1",
        title: "A sandwich of copper and glass",
        sections: [
          {
            h: "Why boards exist",
            p: "Early electronics were wired by hand: every connection a separate piece of wire soldered between two terminals, a slow and error-prone job. A printed circuit board (PCB) replaces that tangle with flat copper roads, called traces, bonded to a stiff insulating sheet. The roads are drawn once in software and then reproduced photographically, so the thousandth board is identical to the first. That repeatability is why a phone with thousands of connections costs so little to build, and why a hobbyist can order ten boards for the price of a pizza. A board does three jobs at once: it holds the parts mechanically, it connects them electrically, and, as this course will show again and again, its geometry quietly shapes how well the circuit works. A trace is not just a wire; its width, its length and the copper underneath it all matter."
          },
          {
            h: "The core: FR-4",
            p: "Most boards are built on FR-4: woven glass-fibre cloth soaked in epoxy resin and cured hard. FR stands for flame retardant. The standard thickness is 1.6 mm, about the thickness of a coin. FR-4 does not conduct, but it is not electrically invisible either. Its dielectric constant, written εr and pronounced epsilon-r, measures how strongly the material stores electric field compared with empty space. For FR-4 it is about 4.3 to 4.6. One consequence is that signals travel through and over FR-4 at roughly half the speed of light, around 15 cm per nanosecond instead of 30. For a blinking LED that is irrelevant; for a 2.4 GHz radio it decides how long an antenna must be and how wide a trace must be. You will meet εr again whenever speed or radio enters the story."
          },
          {
            h: "Copper, mask and silkscreen",
            p: "Copper foil is laminated onto the faces of the core and then etched into traces and pads. Its thickness is quoted by weight: 1 oz copper means one ounce spread over one square foot, which works out to about 35 µm, half the thickness of a human hair. Over the copper goes solder mask, a thin polymer coat, usually green, that covers everything except the pads where parts are soldered. Mask stops solder from bridging between neighbouring pads and protects copper from corrosion. The exposed pads get a surface finish so they solder well: HASL, a dip in molten tin alloy, or ENIG, a thin layer of gold over nickel that stays flat for tiny parts. On top of everything sits the silkscreen, the white printed lettering that names parts (R1, C2), marks polarity and labels connectors. Silkscreen is ink only; it carries no current."
          },
          {
            h: "Two layers, four layers: the stackup",
            p: "A two-layer board has copper on the top and the bottom of one core. A four-layer board adds two copper sheets inside, separated by prepreg, sheets of glass cloth with partly-cured resin that melt and bond everything under heat and pressure. The order and spacing of all these layers is called the stackup. On a typical 1.6 mm four-layer board from a budget fab, the outer copper sits only about 0.2 mm above the first inner layer, while on a two-layer board the top copper is about 1.5 mm from the bottom copper. That distance turns out to be one of the most important numbers in layout. A signal trace close to a solid ground layer behaves far better than one floating high above it, which is why serious radio boards are usually four layers with an inner layer devoted entirely to ground."
          }
        ],
        keyIdeas: [
          "A PCB holds parts, connects them, and through its geometry influences how well the circuit works.",
          "FR-4 is glass-fibre epoxy with εr ≈ 4.3–4.6, so signals on it travel at roughly half the speed of light.",
          "1 oz copper is about 35 µm thick; solder mask covers copper except pads; silkscreen is just ink.",
          "The stackup is the order and spacing of layers, and the distance from a trace to the ground layer matters a lot."
        ],
        widget: "stackup",
        widgetIntro: "Switch between 2 and 4 layers and compare the distance from the top copper to the next copper layer. Notice how much closer the inner ground layer sits on a four-layer board."
      },
      {
        id: "m01-l2",
        title: "Holes, vias and how a board is made",
        sections: [
          {
            h: "Vias: stairwells between floors",
            p: "Traces on the top cannot cross each other, so connections often need to hop to another layer. A via is a small hole drilled through the board whose wall is plated with copper, joining a pad on one layer to a pad on another, like a stairwell between floors of a building. A typical low-cost via has a 0.3 mm drill with a ring of copper around it about 0.6 mm across. Plating inside the barrel is only around 20 to 25 µm thick. Each via adds a little resistance, about one or two thousandths of an ohm, and a little inductance, roughly 0.5 to 1 nanohenry through a 1.6 mm board. That is nothing for a slow signal but noticeable for heavy currents and radio signals, which is why power connections often use several vias side by side."
          },
          {
            h: "How a board is manufactured",
            p: "The factory starts with copper-clad panels. Holes are drilled by machine, then a chemical bath deposits a thin conductive film on the bare hole walls so that copper can be electroplated onto them. Next comes imaging: the panel is coated with light-sensitive resist and exposed through a pattern made from your design, so that the resist hardens only where copper should stay. An etching bath dissolves the unprotected copper, the resist is stripped, and your traces appear. Solder mask is applied and exposed the same way, the pad finish is added, silkscreen is printed, and every connection is electrically tested, often by flying probes that touch each net. Finally the outline is milled out of the panel. The files you export, Gerbers for each layer plus a drill file, are literally the instructions for these steps."
          },
          {
            h: "Why there are minimum sizes",
            p: "Etching eats sideways as well as down, drills wander slightly, and layers never line up perfectly. So every factory publishes limits. For a standard JLCPCB two-layer board the minimum trace width and the minimum gap between copper features are both 0.127 mm (5 mil), the smallest drill is 0.3 mm, and copper must stay a little way back from the board edge, roughly 0.3 mm, so the milling cutter does not expose it. Designing right at the limit usually works but leaves no margin, so many designers use 0.2 mm traces and 0.2 mm gaps as everyday defaults and save the minimums for tight spots. The designer's fab preset loads these rules, and the design-rule check compares every trace, gap and hole against them before you spend money."
          }
        ],
        keyIdeas: [
          "A via is a plated hole connecting layers; a typical cheap via is a 0.3 mm drill with about a 0.6 mm pad.",
          "Each via adds roughly 1–2 mΩ and 0.5–1 nH, which matters for heavy currents and RF.",
          "Boards are made by drilling, plating, imaging, etching, masking, printing and testing.",
          "Fab limits (0.127 mm trace and space, 0.3 mm drill at JLCPCB standard) come from the physical process."
        ],
        widget: "via",
        widgetIntro: "Change the drill size and board thickness and watch the via resistance and inductance. Notice that a thicker board means a longer via and more inductance."
      },
      {
        id: "m01-l3",
        title: "Units, part sizes and the design flow",
        sections: [
          {
            h: "Millimetres and mils",
            p: "PCB design mixes two unit systems. The metric world uses millimetres. The older American system uses the mil, one thousandth of an inch, which is 0.0254 mm. So 1 mm is about 39.4 mil, 0.127 mm is 5 mil and 0.254 mm is 10 mil. You will see both in datasheets and fab rules, sometimes on the same page. Through-hole parts and breadboards use a 0.1 inch spacing, 2.54 mm, while modern chips use metric pitches such as 0.5 mm between pins. This app works in millimetres, but it pays to recognise the common mil values when you read older guides: a 6/6 rule means 6 mil traces and 6 mil gaps, about 0.15 mm each."
          },
          {
            h: "Reading part size codes",
            p: "Small surface-mount resistors and capacitors come in standard boxes named by their size. The common names are imperial: an 0603 part is 0.06 by 0.03 inch, about 1.6 by 0.8 mm; an 0402 is about 1.0 by 0.5 mm; an 0805 is about 2.0 by 1.25 mm. Here is a classic trap: metric codes also exist, and metric 0603 means 0.6 by 0.3 mm, a part so small it is nearly dust. When a code is ambiguous, check the actual dimensions. Bigger parts are easier to solder by hand and can handle more voltage and power; smaller parts save space and, as you will learn in the decoupling module, have less built-in inductance, which helps at high frequency."
          },
          {
            h: "From schematic to factory",
            p: "A schematic says what connects to what. A PCB layout says where everything physically sits. The usual flow is: draw the schematic, give every part a footprint (the copper pads that match its pins), set the board outline, place parts, route traces, pour ground copper, run the design-rule check, and export. The design-rule check, or DRC, is a spell checker for boards: errors are things that will almost certainly break the board, such as a missing connection or two nets too close together, while warnings point to things that may work but deserve a second look. Export bundles Gerbers, the drill file, a bill of materials (BOM, the list of parts) and a pick-and-place file (CPL, where each part sits and how it is rotated) so a factory can build and even assemble your design."
          }
        ],
        keyIdeas: [
          "1 mil = 0.0254 mm; 1 mm ≈ 39.4 mil; 5 mil ≈ 0.127 mm.",
          "Imperial 0603 is about 1.6 × 0.8 mm, while metric 0603 is a tiny 0.6 × 0.3 mm: check dimensions.",
          "The flow is schematic → footprints → outline → place → route → pour → DRC → export.",
          "DRC errors almost certainly break the board; warnings deserve a second look."
        ],
        widget: null,
        widgetIntro: ""
      }
    ],
    quiz: [
      {
        q: "Why does a signal on a PCB travel more slowly than light does in air?",
        options: [
          "Copper has resistance, which slows the electrons down",
          "Solder mask absorbs part of the signal",
          "Signals have to pass through vias, which act like speed bumps",
          "The electric field lives partly in FR-4, whose dielectric constant of about 4.3–4.6 slows the wave"
        ],
        answer: 3,
        explain: "The signal is an electromagnetic wave guided by the trace, and its speed depends on the material the field passes through. FR-4 stores more field than air, cutting the speed to about half. Copper resistance causes loss and heating, not slowing of the wave."
      },
      {
        q: "A friend's design uses 0.1 mm traces and 0.1 mm gaps throughout because it looks neat. What is the main risk with a standard JLCPCB two-layer order?",
        options: [
          "Nothing; narrower traces always work better",
          "The traces will be too stiff to bend",
          "Those features are below the fab's 0.127 mm minimum, so the board may be rejected or come back with breaks and shorts",
          "The silkscreen will not print over them"
        ],
        answer: 2,
        explain: "Etching and alignment set real limits. 0.1 mm is below the 0.127 mm minimum for the standard process. Narrow traces are not better in general; they carry less current and are harder to make."
      },
      {
        q: "Which statement about solder mask is correct?",
        options: [
          "It covers the copper except where parts are soldered, preventing solder bridges and corrosion",
          "It is the layer of copper that carries ground",
          "It is the white printed text that names the parts",
          "It is the glass-fibre core of the board"
        ],
        answer: 0,
        explain: "Solder mask is the thin, usually green, coating with openings only over pads. The white text is silkscreen, which carries no current, and the glass-fibre core is FR-4."
      },
      {
        q: "A datasheet asks for a 10 mil minimum trace. What is that in millimetres?",
        options: ["0.010 mm", "0.10 mm", "0.254 mm", "2.54 mm"],
        answer: 2,
        explain: "One mil is 0.0254 mm, so 10 mil is 0.254 mm. The tempting 0.10 mm comes from treating mils as hundredths of a millimetre, which they are not."
      },
      {
        q: "Why do serious radio boards so often use four layers instead of two?",
        options: [
          "Four layers make the board stronger so the antenna does not bend",
          "An inner ground layer only about 0.2 mm below the top traces gives every signal a close, solid reference",
          "Four-layer boards are always cheaper to make",
          "Two-layer boards cannot have vias"
        ],
        answer: 1,
        explain: "The short distance between a top trace and an inner ground layer keeps signal fields tight, makes controlled impedance easy with narrow traces and reduces emissions. Two-layer boards have vias too, and four layers cost more, not less."
      }
    ],
    project: {
      title: "Build it: your first board, a pocket LED light",
      brief: "You will lay out a tiny board that lights an LED when you press a button: battery pads, a push button, a 330 Ω current-limiting resistor and a red LED. With a 3 V coin cell the LED gets about (3 − 2) / 330 ≈ 3 mA, gentle but visible. The circuit is trivial on purpose. The goal is to walk the whole journey once, from an empty board to a fab-ready zip, so every later module can focus on one skill at a time. Keep it within 25 × 15 mm, route every connection, pass the design-rule check and export.",
      starter: "led",
      steps: [
        "Open the project. The PCB designer loads the starter with J1 (battery pads), SW1 (button), R1 (330 Ω) and D1 (red LED) beside the board.",
        "In the Board panel set width 25 mm and height 15 mm, 2 layers, 1.6 mm thick, 1 oz copper, and choose the JLCPCB standard 2-layer fab preset.",
        "Drag J1 to the left end of the board. Battery wires or a coin-cell holder will attach here, so keep it about 1 mm in from the edge.",
        "Follow the signal path from left to right: drag SW1 next, then R1, then D1 near the right end. A board that reads like a sentence is easier to route and to debug.",
        "Tap R1 and use Rotate until its pads line up between SW1's output pad and D1's anode pad. Rotate D1 so its cathode faces back toward J1's BT− pad.",
        "In the toolbar set trace width to 0.4 mm and layer to Top. Tap J1's BT+ pad, then SW1's BAT pad to route net BAT.",
        "Route SW_OUT from SW1 to R1, then LED_A from R1 to D1's anode. Tap to add corners and keep each trace short and direct.",
        "Route GND from D1's cathode back to J1's BT− pad. If it has to cross another trace, switch the layer to Bottom while routing to drop a via, run underneath, and switch back to Top (a second via) to land on the pad.",
        "Use Measure to check that no part or trace sits closer than about 0.5 mm to the board edge.",
        "Run Check (DRC). Tap each error to zoom to it, fix it, and run Check again until no errors remain.",
        "Tap Export to download the Gerber, drill, BOM and pick-and-place zip. That zip is everything a factory needs."
      ],
      goals: [
        { type: "routed", label: "Every connection is routed" },
        { type: "drc", level: "error", label: "No DRC errors" },
        { type: "boardSize", maxW: 25, maxH: 15, label: "Board no larger than 25 × 15 mm" },
        { type: "exported", label: "Fab zip exported" }
      ],
      hints: [
        "If ‘routed’ stays red, run Check: the unrouted-connection items show exactly which pads are still waiting. A trace must end on a pad of the same net, not just near it.",
        "Clearance errors usually mean a trace squeezes between two pads. Move the part a millimetre or reroute around it rather than shrinking the width.",
        "Copper-too-close-to-edge errors vanish when you drag the part inward or pull the trace corner away from the outline.",
        "If the board-size goal fails, check the Board panel: width must be 25 mm or less and height 15 mm or less, not the other way round.",
        "The exported goal only goes green after you actually download the zip from Export."
      ],
      reflection: "Look at your finished board and ask: if you had to hand-solder it, which part would be hardest to reach? Thinking about assembly while placing is a habit that pays off on every future board."
    },
    reference: ["pcb-anatomy-stackup", "pcb-vias", "pcb-dfm-fab", "pcb-trace-width-current", "theory-ohms-law"]
  },

  // ───────────────────────────────────────────────────────────── Module 2
  {
    id: "m02-current-and-heat",
    num: 2,
    title: "Current, heat and trace width",
    level: "Foundations",
    minutes: 40,
    summary: "Copper is a very good conductor, but not a perfect one. Learn how much current a trace can carry, why voltage drop often matters more than heat, and how to size power traces and vias with real numbers.",
    objectives: [
      "Estimate the resistance of a trace from its length and width using the idea of squares",
      "Use the IPC-2221 relationship to choose a trace width for a current and temperature rise",
      "Calculate voltage drop along a power path and judge whether a regulator still has enough headroom",
      "Explain why inner layers need wider traces and why vias are often used in groups",
      "Route a power path with widths that suit each net's current"
    ],
    lessons: [
      {
        id: "m02-l1",
        title: "Why copper gets warm",
        sections: [
          {
            h: "Resistance by the square",
            p: "Copper has a small resistance, and on a board there is a neat trick for estimating it. Imagine cutting a trace into squares, each as long as the trace is wide. Every square of 1 oz copper has about 0.5 milliohms of resistance, whatever its size: a 0.2 mm square and a 2 mm square are the same, because the bigger square is both longer and wider in equal proportion. So a trace's resistance is simply 0.5 mΩ times its length divided by its width. A 0.3 mm wide, 50 mm long trace is about 167 squares, roughly 83 mΩ. That sounds tiny, but resistance turns current into heat and into lost voltage, and both effects grow as currents rise. Doubling the width halves the squares and halves the resistance."
          },
          {
            h: "Heat grows with the square of current",
            p: "The power wasted in a trace is current squared times resistance, P = I²R. Our 83 mΩ trace carrying 1 A wastes 83 mW, spread along its length, which is barely noticeable. At 2 A it wastes four times as much, 330 mW, and the trace warms visibly. The heat has to escape into the surrounding board and air, so the trace settles at some temperature above its surroundings. A thin trace has little surface to shed heat and little copper to carry current, so it suffers twice. Engineers therefore pick a temperature rise they are happy with, commonly 10 °C, sometimes 20 °C, and size the trace so it never exceeds that. Copper's resistance also climbs about 0.4 % per degree, so a hot trace gets slightly worse as it warms."
          },
          {
            h: "The IPC-2221 rule of thumb",
            p: "The long-standing industry guide, IPC-2221, condenses many experiments into one formula: allowed current I = k × ΔT^0.44 × A^0.725, where ΔT is the temperature rise in °C, A is the copper cross-section in square mils, and k is 0.048 for outer layers and 0.024 for inner layers. You do not need to compute it by hand; the tool does that. What matters is the pattern. For 1 A on an outer layer of 1 oz copper with a 10 °C rise, you need about 0.3 mm. Inner layers are buried in glass-epoxy that conducts heat poorly, so the same current needs about 0.8 mm there. Going to 2 oz copper roughly halves the width. Newer research (IPC-2152) shows nearby copper planes help cool traces, so IPC-2221 is a safe, slightly cautious starting point."
          }
        ],
        keyIdeas: [
          "Each square of 1 oz copper is about 0.5 mΩ, so resistance = 0.5 mΩ × length ÷ width.",
          "Heating goes as I²R: double the current, four times the heat.",
          "For 1 A, 10 °C rise, 1 oz outer copper, a trace needs about 0.3 mm; an inner layer needs about 0.8 mm.",
          "2 oz copper roughly halves the width needed for the same current."
        ],
        widget: "tracewidth",
        widgetIntro: "Set 1 A, 1 oz and 10 °C and read the outer-layer width, then switch to an inner layer and to 2 oz. Notice how strongly the layer and copper weight change the answer."
      },
      {
        id: "m02-l2",
        title: "Voltage drop: the quieter problem",
        sections: [
          {
            h: "Ohm's law steals your headroom",
            p: "Long before a trace gets hot it can rob your circuit of voltage. Ohm's law says the voltage lost along a conductor is current times resistance, V = I × R. A 100 mΩ path carrying 300 mA loses 30 mV; during a radio transmit burst of 500 mA it loses 50 mV. Why care about a few tens of millivolts? Because many circuits run close to the edge. A linear regulator such as the AP2112K needs its input to stay a few hundred millivolts above its 3.3 V output, its dropout voltage, about 250 mV at full load. A lithium battery near empty sits around 3.5 V. That leaves only 200 mV for everything in between: the battery switch, the traces, the connector. Every milliohm counts in that budget, and a supply that browns out during a transmit burst causes resets that are maddening to track down."
          },
          {
            h: "Ground carries the same current",
            p: "Current flows in loops, so whatever flows out on a power trace flows back along ground. A thin ground return drops just as much voltage as a thin supply trace, and it does something sneakier: it shifts the meaning of zero volts. If a sensor's ground and the microcontroller's ground differ by 20 mV because a motor's current flows between them, an analog reading can be wrong by that much, perhaps dozens of counts on a sensitive converter. That is why the next module treats ground as a wide, solid plane rather than as a set of thin traces. For now remember: a power path is a loop, and both halves of the loop need to be generous."
          },
          {
            h: "Power traces versus signal traces",
            p: "Most traces on a board are signals carrying microamps to a few milliamps, the language of logic levels and sensors. For them, 0.15 to 0.25 mm is plenty, and narrow traces leave room for neat routing. Power nets are different: supply inputs, battery lines, regulator outputs and anything feeding a radio or motor. A good habit is wide where you can, narrow only where you must. Run power at 0.5 to 1 mm or more across open board, and neck down only for the last millimetre where a small chip pad cannot accept a wide trace. Choose 2 oz copper only when space is truly tight; it costs more and forces larger minimum gaps. Often a short, wide trace or a copper pour beats heavier copper."
          }
        ],
        keyIdeas: [
          "Voltage drop V = I × R often matters before heating does.",
          "Regulators need headroom: a low battery plus path losses can push an LDO into dropout.",
          "The ground return carries the same current and its drop shifts the circuit's zero-volt reference.",
          "Signals: 0.15–0.25 mm. Power: 0.5–1 mm or more, necking down only at small pads."
        ],
        widget: null,
        widgetIntro: ""
      },
      {
        id: "m02-l3",
        title: "Vias and heat at the parts",
        sections: [
          {
            h: "A via is a short, thin tube of copper",
            p: "When a power trace changes layer it squeezes through a via, a tube whose wall is only about 20 µm of plated copper. Unrolled, the barrel of a 0.3 mm via is a strip about 0.94 mm wide but thinner than 1 oz foil, so electrically it behaves much like a short 0.5 mm trace. Its resistance through a 1.6 mm board is around 1.5 mΩ, and it can carry roughly 1 to 1.5 A before warming 10 °C. Its inductance, about 0.5 to 1 nH, matters more when current changes quickly. The practical rule is simple: for power, use two or more vias at every layer change, side by side. They share the current, their resistances combine in parallel, and if one is slightly under-plated the others carry on."
          },
          {
            h: "Copper as a heat sink",
            p: "Traces are not the only things that get warm. A linear regulator turns the voltage it drops into heat: an LDO taking 4.6 V down to 3.3 V at 300 mA dissipates (4.6 − 3.3) × 0.3 ≈ 0.39 W. In a tiny SOT-23 package that can mean a temperature rise of tens of degrees or more. The board itself is the heat sink. Wide copper connected to the regulator's pins, especially its ground and input pins, spreads the heat sideways, and a few vias carry it to copper on the other side. Large ground pours help everything stay cooler. When a datasheet lists thermal resistance in °C/W, it usually assumes a specific amount of copper, so a cramped layout can run hotter than the datasheet suggests."
          }
        ],
        keyIdeas: [
          "A 0.3 mm via is about 1.5 mΩ and carries roughly 1–1.5 A; use two or more for power.",
          "Parallel vias share current and give redundancy against weak plating.",
          "An LDO wastes (Vin − Vout) × I as heat; board copper is its heat sink.",
          "Wide copper and a few vias around hot parts lower their temperature."
        ],
        widget: "via",
        widgetIntro: "Find the current a single 0.3 mm via can carry, then imagine your power path needs 1.5 A. How many vias would you use at each layer change?"
      }
    ],
    quiz: [
      {
        q: "Trace A is 0.2 mm wide and 20 mm long. Trace B is 1 mm wide and 100 mm long. Both are 1 oz copper. How do their resistances compare?",
        options: [
          "B has five times the resistance because it is five times longer",
          "A has five times the resistance because it is five times narrower",
          "They are the same, because both are 100 squares long",
          "It depends on the voltage applied"
        ],
        answer: 2,
        explain: "Length divided by width is 100 for both traces, so both are 100 squares of about 0.5 mΩ, roughly 50 mΩ each. Looking only at length or only at width gives the wrong answer; it is the ratio that matters."
      },
      {
        q: "You double the current through a trace. What happens to the heat it produces?",
        options: ["It stays the same", "It doubles", "It quadruples", "It halves, because the trace gets more efficient"],
        answer: 2,
        explain: "Power lost is I²R, so twice the current gives four times the heat. This is why a trace that is merely warm at 1 A can be alarmingly hot at 2 A."
      },
      {
        q: "A battery-powered board browns out only near the end of the battery and only when its radio transmits. Which layout fix most directly helps?",
        options: [
          "Make the battery and 3.3 V paths, and their ground return, shorter and wider so less voltage is lost during the current burst",
          "Make the data traces narrower so they use less current",
          "Change the silkscreen colour",
          "Move the LED closer to the battery"
        ],
        answer: 0,
        explain: "Near empty, the battery has little headroom above the regulator's dropout. During the transmit burst, I × R losses in the power path and in ground push the regulator's input too low. Cutting path resistance restores margin. Data traces carry tiny currents and do not affect this."
      },
      {
        q: "Why does an inner-layer trace need to be much wider than an outer-layer trace for the same current?",
        options: [
          "Inner copper is a different metal",
          "It is surrounded by glass-epoxy that conducts heat poorly, so it cannot shed heat as easily",
          "Inner layers carry higher voltage",
          "The fab etches inner layers thinner on purpose"
        ],
        answer: 1,
        explain: "Outer traces can lose heat to the air; inner traces are buried in an insulating sandwich. IPC-2221 reflects this with a k factor half as large for inner layers, which leads to roughly 2.5 times the width for the same temperature rise."
      },
      {
        q: "A power net must change layers while carrying about 1.5 A. What is the sensible choice?",
        options: [
          "One 0.3 mm via; vias have no resistance",
          "Two or three vias side by side, so they share the current",
          "Avoid vias completely by routing the power trace around the whole board",
          "One via with a 0.1 mm drill to keep it compact"
        ],
        answer: 1,
        explain: "A single 0.3 mm via is good for roughly 1 to 1.5 A, so one is at its limit. Several vias in parallel cut resistance, heating and inductance. A long detour adds more resistance than the vias would, and 0.1 mm is below the fab's drill minimum."
      }
    ],
    project: {
      title: "Build it: a power path that does not sweat",
      brief: "This board is the power heart of a small gadget: USB-C in, a Schottky diode and P-MOSFET that switch automatically between USB and a battery, and an LDO regulator producing 3.3 V for a load of about 300 mA. Every power net must carry real current without wasting voltage, while the tiny configuration lines (CC1, CC2) can stay thin. You will size each net deliberately, route the power path at 0.5 mm or wider, and confirm with the design-rule check that no trace is too narrow for its current.",
      starter: "power",
      steps: [
        "In the Board panel confirm 30 × 20 mm, 2 layers, 1.6 mm, 1 oz copper and the JLCPCB standard 2-layer preset.",
        "Open the trace width tool from the lesson and enter 0.5 A at 10 °C rise on an outer layer. It asks for only about 0.15 mm, but you will use 0.6 mm to keep voltage drop low and leave margin.",
        "Drag J1 (USB-C) to the left edge with its opening facing off the board. Place C1 right beside J1's VBUS pins.",
        "Place D1, Q1 and U1 in a line to the right of J1, in the order power flows. Put J2 (battery pads) near Q1, C2 at U1's input, C3 and C4 at U1's output, and J3 (output pads) at the right edge.",
        "Place R1 and R2 close to J1's CC1 and CC2 pins, and R3 near Q1's gate.",
        "Set width 0.6 mm and layer Top. Route VBUS from J1 to C1 and D1's anode, then on to R3 and Q1's gate. The goal checks every VBUS trace, so keep even the short gate hop at 0.5 mm or more.",
        "Route VSYS from D1's cathode to Q1's source, C2, and U1's IN and EN pins at 0.6 mm. If a pad on U1 is crowded, use 0.5 mm for the last millimetre, never narrower.",
        "Route BAT from J2 to Q1's drain at 0.6 mm, then 3V3 from U1's OUT through C3 and C4 to J3 at 0.6 mm.",
        "Change width to 0.2 mm and route CC1 and CC2 to R1 and R2. These carry microamps, so thin is fine.",
        "Route GND at 0.6 mm, using the Bottom layer for long runs. Use two vias side by side wherever ground changes layer.",
        "Tap VBUS, VSYS and 3V3 in turn and read their length and width in the info bar. Estimate each net's resistance with 0.5 mΩ × length ÷ width.",
        "Run Check. Fix any ‘trace too narrow for its current’ or clearance items, then run Check again."
      ],
      goals: [
        { type: "routed", label: "Every connection is routed" },
        { type: "traceWidth", net: "VBUS", min: 0.5, label: "All VBUS traces at least 0.5 mm" },
        { type: "traceWidth", net: "VSYS", min: 0.5, label: "All VSYS traces at least 0.5 mm" },
        { type: "traceWidth", net: "3V3", min: 0.5, label: "All 3V3 traces at least 0.5 mm" },
        { type: "drc", level: "error", label: "No DRC errors" }
      ],
      hints: [
        "If a width goal stays red, tap the net to highlight it; one forgotten thin segment, often a short hop to a gate or enable pin, is usually the culprit. Tap it and change its width.",
        "Width changes apply per trace. If you started routing at 0.2 mm and changed later, older segments keep the old width.",
        "If a 0.6 mm trace will not fit between pads without a clearance error, approach the pad from a different side or nudge the part rather than narrowing below 0.5 mm.",
        "Unrouted GND items mean a ground pad still has no path; a short trace plus a via to a bottom ground trace usually fixes it.",
        "If routing feels tangled, the placement is fighting you. Rearrange parts so power flows left to right before routing more."
      ],
      reflection: "Your 3V3 net carries about 300 mA. Using its length and width, how many millivolts does it lose between U1 and J3? Would that ever matter for a 3.3 V chip with a ±10 % supply tolerance?"
    },
    reference: ["pcb-trace-width-current", "pcb-vias", "pcb-power-layout", "pcb-thermal", "theory-current-wire-gauge", "linear-regulator"]
  },

  // ───────────────────────────────────────────────────────────── Module 3
  {
    id: "m03-ground-and-return",
    num: 3,
    title: "Ground planes and return paths",
    level: "Foundations",
    minutes: 40,
    summary: "Every signal is half of a loop, and the half you never draw, the return path through ground, decides how quiet your board is. Learn why a solid ground plane works, how slots and splits wreck it, and how to pour and stitch ground properly.",
    objectives: [
      "Explain why every current needs a return path and where that path flows at low and high frequency",
      "Relate loop area to inductance, emissions and noise pickup",
      "Recognise slots, splits and islands that force return currents into long detours",
      "Decide when a star ground makes sense and when a solid plane is better",
      "Pour ground on a two-layer board and stitch it with vias"
    ],
    lessons: [
      {
        id: "m03-l1",
        title: "Every current comes home",
        sections: [
          {
            h: "The half of the circuit you never draw",
            p: "In a schematic, ground is a little symbol at the bottom of a part, as if current simply disappeared into it. It does not. Every electron that leaves a chip's output pin must find its way back to that chip's ground pin, completing a loop. The trace you draw is only the outbound half; the return half flows through the ground copper. Ground is not a magic sink with zero resistance; it is a conductor like any other, with resistance and, more importantly at speed, inductance. Thinking about the return path is the single biggest mindset change between drawing a schematic and designing a board. A useful question to ask about every important signal is: where exactly does its current come home, and how big is the loop it draws?"
          },
          {
            h: "Slow currents spread, fast currents follow",
            p: "At steady, slow currents the return spreads out across the ground plane along the path of least resistance, taking the widest, most direct route. As the signal speeds up, a different force takes over. A loop of current creates a magnetic field, and that field resists change; this is inductance. The smaller the loop, the less inductance. Above roughly a hundred kilohertz on typical boards, the return current chooses the path of least inductance, which means it flows in the ground directly underneath the signal trace, mirroring every bend. Picture a dog on a short leash following its owner along a winding path. On a two-layer board the return is concentrated in a stripe of ground a few board-thicknesses wide under the trace. That is a beautiful, automatic behaviour, as long as the ground under the trace is actually there."
          },
          {
            h: "Loop area is antenna area",
            p: "Any loop of changing current is a small antenna. It radiates energy, and it also picks up energy from nearby fields. The strength of both effects grows with the loop's area and climbs steeply with frequency, roughly with its square. A signal trace over solid ground forms a loop whose area is the trace length times the tiny height above the plane, almost nothing. Route that same signal with its return forced along a distant ground trace and the loop might enclose several square centimetres, hundreds of times larger. This is why boards with thin, wandering ground traces fail emissions tests and suffer mysterious glitches, and why a solid plane quietly fixes problems you never knew you had."
          }
        ],
        keyIdeas: [
          "Every signal current returns to its source through ground; the return path is half the circuit.",
          "Slow currents spread along least resistance; fast currents return directly under the trace along least inductance.",
          "Loop area sets inductance, radiated emissions and noise pickup.",
          "A trace over solid ground has a tiny loop; a trace with a distant return has a huge one."
        ],
        widget: "returnpath",
        widgetIntro: "Start with a solid plane and note the loop size and field estimate. Then add a slot under the trace and watch the return current detour around it and the radiated field jump."
      },
      {
        id: "m03-l2",
        title: "Slots, splits and the star",
        sections: [
          {
            h: "How a slot sabotages a plane",
            p: "On a two-layer board it is tempting to route a long trace across the bottom ground layer. That trace cuts the ground copper into two halves joined only at the ends, a slot. Any fast signal crossing above that slot loses its return path directly underneath; the return current must run along the slot to its end, around, and back. The loop balloons from a thin sliver to the full size of the slot. A 20 mm slot can multiply a loop's area many times over, and with it the emissions and susceptibility. The cure is usually easy: keep bottom-layer traces short, use them as little jumpers that pass under one obstacle, and run long traces on top. A short cut in the plane costs almost nothing; a long one costs a lot."
          },
          {
            h: "Split planes: often a cure worse than the disease",
            p: "Older application notes often recommended splitting ground into separate analog and digital regions joined at one point. The idea was to keep noisy digital currents out of sensitive analog ground. The trouble is that any signal crossing the split has no return path beneath it and makes a huge loop. Modern practice for most boards is one continuous ground plane, with noise controlled by placement: keep digital parts and their currents in one area and analog parts in another, so their return currents, which follow their own traces, never cross. The plane stays whole; the currents stay separate because of where you put things. If a split truly cannot be avoided, every signal crossing it should pass over a bridge of copper or a stitching capacitor placed right beside the crossing."
          },
          {
            h: "Star grounding and where it belongs",
            p: "Star grounding runs a separate ground wire from each section to one central point, so that heavy currents in one section never share copper with sensitive measurements in another. It is excellent for low-frequency, high-precision work: audio amplifiers, load-cell scales, power supplies with large currents. Its weakness is speed: each long star wire is an inductor, useless for fast edges and radio. Many good designs combine the ideas, using a solid plane for everything fast and arranging parts so heavy currents, like a motor driver's, flow straight from their connector to their load without passing beneath delicate sensors. Ask what each current is doing and where it flows, and the right choice usually becomes obvious."
          }
        ],
        keyIdeas: [
          "A long trace cut through the ground plane creates a slot that forces return currents into big detours.",
          "Keep bottom-layer traces on two-layer boards short, like jumpers, and run long traces on top.",
          "Prefer one continuous ground plane and separate noisy and quiet circuits by placement.",
          "Star grounding suits low-frequency precision and high-current paths, not fast signals."
        ],
        widget: null,
        widgetIntro: ""
      },
      {
        id: "m03-l3",
        title: "Pouring and stitching ground",
        sections: [
          {
            h: "Copper pours",
            p: "A copper pour fills the empty areas of a layer with copper connected to a chosen net, almost always ground. On a two-layer board a good pattern is a mostly solid ground pour on the bottom and a top pour that fills the gaps between parts and traces. The pour automatically keeps its clearance from other nets and connects to ground pads, often through thermal reliefs, small spokes that let a soldering iron heat the pad without the whole pour soaking up the heat. Watch for two pour problems. Islands are patches of copper that ended up connected to nothing; they float and can act as antennas. Slivers are thin fingers of pour squeezed between traces; they add little and can peel. Good designers inspect a pour, not just generate it."
          },
          {
            h: "Stitching vias tie the layers together",
            p: "A top ground pour and a bottom ground pour are only one ground if they are connected often. Stitching vias are GND vias scattered across the pours that do exactly this, giving return currents a short way to change layers and preventing pieces of top pour from behaving like separate plates. How far apart? For radio work the rule is about one twentieth of the wavelength at the highest frequency you care about. At 2.4 GHz the wavelength on FR-4 is around 60 to 70 mm, so spacing near 3 mm. For a board with no radio, a grid every 5 to 10 mm is plenty. Put extra vias next to every ground pad of a chip or connector, where return currents need to drop to the plane, and along the edges of pours."
          }
        ],
        keyIdeas: [
          "A ground pour fills empty copper with GND; inspect it for floating islands and thin slivers.",
          "Stitching vias join top and bottom ground so they act as one.",
          "Space stitching vias about λ/20 for radio boards (≈ 3 mm at 2.4 GHz) and 5–10 mm otherwise.",
          "Add a ground via right next to each ground pad so return current can reach the plane quickly."
        ],
        widget: "wavelength",
        widgetIntro: "Enter 2.4 GHz and read the stitching-via spacing for FR-4. Then try 100 MHz and see how relaxed the spacing becomes for slower boards."
      }
    ],
    quiz: [
      {
        q: "A fast clock trace runs on the top of a two-layer board with a solid ground plane beneath. Where does most of its return current flow?",
        options: [
          "Spread evenly over the whole ground plane",
          "Through the shortest straight line back to the power connector",
          "Through the air as radio waves",
          "In the ground directly beneath the trace, following its path"
        ],
        answer: 3,
        explain: "At high frequency the return chooses the lowest-inductance path, which is the one that keeps the loop smallest: directly under the trace. The straight-line or spread-out picture is only true for slow or steady currents."
      },
      {
        q: "You route a 25 mm power trace across the middle of the bottom ground pour, and several fast signals on top cross over it. What have you created?",
        options: [
          "A useful shield between top and bottom",
          "A slot that forces those signals' return currents to detour around its ends, enlarging their loops",
          "A heat sink for the power trace",
          "Nothing important, as long as the power trace is wide"
        ],
        answer: 1,
        explain: "The trace splits the plane. Return currents that wanted to flow under the signals now go around the slot, multiplying loop area, emissions and noise pickup. Routing that power on top, or as short bottom hops, avoids it."
      },
      {
        q: "Why are floating islands of copper pour a problem?",
        options: [
          "They are not connected to anything, so they can pick up and re-radiate noise like small antennas",
          "They make the board heavier",
          "They short-circuit nearby traces",
          "They prevent the silkscreen from printing"
        ],
        answer: 0,
        explain: "An island has no connection to ground, so it does none of a pour's useful work and can couple noise between nearby traces. Either stitch it to ground with a via or delete it."
      },
      {
        q: "For a 2.4 GHz radio board, roughly how far apart should ground stitching vias be?",
        options: ["About 30 mm", "About 15 mm", "About 3 mm", "About 0.3 mm"],
        answer: 2,
        explain: "The λ/20 rule with a wavelength of about 60–70 mm on FR-4 gives about 3 mm. Fifteen or thirty millimetres leaves gaps a 2.4 GHz signal can leak through; 0.3 mm is far closer than needed and below sensible via spacing."
      },
      {
        q: "A precision weighing scale has a load-cell amplifier and a heater that draws 2 A. Which grounding approach fits best?",
        options: [
          "Thin ground traces wherever they fit",
          "Split the plane under every chip",
          "Arrange things so the heater's 2 A flows directly between its connector and the heater, never through the copper under the amplifier, using a star-style connection or careful placement",
          "Ground does not matter at low frequency"
        ],
        answer: 2,
        explain: "At low frequency, shared resistance is the enemy: 2 A through a few milliohms of shared ground creates millivolts of error on a sensor signal measured in microvolts. Keeping heavy currents on their own path, by star connection or placement, protects the measurement."
      }
    ],
    project: {
      title: "Build it: a power board with a real ground",
      brief: "You will revisit the USB-plus-battery power board, but this time ground will not be a set of traces: it will be a solid copper pour on the bottom layer, tied to the top by stitching vias. The challenge is discipline. Every power trace you are tempted to run along the bottom becomes a slot in that ground, so you will route power on top and keep the bottom whole. A board laid out this way is quieter, cooler and more tolerant of the 300 mA load bursts from the regulator's output.",
      starter: "power",
      steps: [
        "Confirm the Board panel: 30 × 20 mm, 2 layers, 1.6 mm, 1 oz, JLCPCB standard preset.",
        "Place parts so power flows left to right: J1 at the left edge, C1 beside its VBUS pins, then D1, Q1 with J2 nearby, U1 with C2 on its input, C3 and C4 on its output, and J3 at the right edge. Auto-place can give you a first draft; tidy it afterwards.",
        "Set layer Top and width 0.6 mm. Route VBUS, VSYS, BAT and 3V3 entirely on the top layer.",
        "Route CC1 and CC2 at 0.2 mm on top. If a trace must cross another, drop to the bottom only for a short hop of a few millimetres, crossing at a right angle, then come straight back up.",
        "Do not draw long ground traces. Instead, at each ground pad on top (J1, R1, R2, R3, C1 to C4, U1, J2, J3) draw a short stub and drop a via so the pad can reach the bottom layer.",
        "Tap Pour GND and choose the bottom layer. Look at the result: the pour should be one continuous sheet with only small holes around vias.",
        "Look for slots. If any bottom trace cuts a long gap through the pour, reroute it on top or make it shorter.",
        "Optionally pour GND on the top layer too, so ground fills the spaces between parts.",
        "Tap Stitch vias to add a grid of ground vias joining the pours. You need at least 6 GND vias in total.",
        "Run Check. Delete or stitch any floating island, fix any unrouted ground pad, and run Check again."
      ],
      goals: [
        { type: "pour", net: "GND", layer: "bottom", label: "Ground poured on the bottom layer" },
        { type: "stitching", net: "GND", minVias: 6, label: "At least 6 ground vias" },
        { type: "routed", label: "Every connection is routed" },
        { type: "drc", level: "error", label: "No DRC errors" }
      ],
      hints: [
        "If a ground pad still shows as unrouted after pouring, it is probably a top-side pad with no via. Add a short stub and a via next to it, or pour ground on the top layer as well.",
        "If the bottom pour looks cut in two, tap the net crossing it and move that trace to the top layer.",
        "The stitching goal counts GND vias, including the ones you dropped next to pads. Stitch vias adds more if you are short.",
        "Clearance errors after pouring usually mean a via was dropped too close to another net's pad; drag the via a little away.",
        "Pours update around changes. If you move parts after pouring, pour again so the copper follows the new layout."
      ],
      reflection: "Compare this board with your Module 2 version. Where does the return current from the 3.3 V load flow now, and how big is its loop compared with when ground was a thin trace?"
    },
    reference: ["pcb-ground-planes-return-paths", "pcb-emi-emc", "pcb-power-layout", "pcb-vias", "theory-reactance-impedance"]
  },

  // ───────────────────────────────────────────────────────────── Module 4
  {
    id: "m04-placement",
    num: 4,
    title: "Placement: the 80 % of layout",
    level: "Core layout",
    minutes: 40,
    summary: "Experienced designers say placement is 80 % of layout: get it right and routing almost does itself. Learn the order of placement, how to group parts into function blocks, keep noisy and quiet circuits apart, and give support parts their rightful spot next to the chip.",
    objectives: [
      "Place mechanically fixed parts first and lock them",
      "Group parts into function blocks arranged along the signal flow",
      "Separate noisy circuits from sensitive ones and reserve keep-out zones",
      "Prioritise support parts such as decoupling and reset components next to their pins",
      "Lay out a microcontroller module board that meets distance goals"
    ],
    lessons: [
      {
        id: "m04-l1",
        title: "Fixed things first",
        sections: [
          {
            h: "Why placement dominates",
            p: "Routing is connecting dots. Placement decides where the dots are. If two parts that talk constantly sit at opposite corners, no amount of clever routing will make their connection short. If a connector is in the middle of the board, every cable will be awkward. That is why experienced designers spend most of their layout time moving parts and very little drawing traces. A good placement has short critical connections, few crossings, clear zones for different jobs, and room to breathe. A useful test: before routing anything, look at the unconnected links between pads. If they form a tidy pattern of short lines, you are ready. If they form a hairball, keep placing."
          },
          {
            h: "The order of placement",
            p: "Start with everything whose position is dictated by the outside world. Connectors go where cables or the enclosure need them, usually at an edge, facing out. Buttons go where a thumb can reach. LEDs go where they will be seen. Mounting holes go where the case has posts. A module with a printed antenna goes at an edge with the antenna region hanging clear, a rule you will study in the radio modules. Lock each of these once placed so you cannot nudge them by accident. Only then place the large chips, choosing their position and rotation so their pins face the parts they connect to. Last come the small supporting parts, which fill in around the chips they serve."
          },
          {
            h: "Function blocks and signal flow",
            p: "Most boards are made of a handful of blocks: power input and regulation, the microcontroller with its support parts, sensors, radio and antenna, user interface. Place each block as a cluster, then arrange the clusters in the order signals flow, like words in a sentence: power enters at one side, is regulated, feeds the processor, which talks to sensors and the antenna on the far side. Flow keeps connections short and stops traces from criss-crossing. It also makes the board readable: when you or someone else debugs it later, the layout tells the story of the circuit. A schematic drawn in the same order is a gift to your future self."
          }
        ],
        keyIdeas: [
          "Placement decides how short and simple routing can be.",
          "Place connectors, buttons, LEDs, mounting holes and antennas first, then lock them.",
          "Then place large chips, rotated so their pins face their partners, then small support parts.",
          "Cluster parts into function blocks and arrange the blocks along the signal flow."
        ],
        widget: null,
        widgetIntro: ""
      },
      {
        id: "m04-l2",
        title: "Noisy neighbours and quiet corners",
        sections: [
          {
            h: "Who makes noise and who hears it",
            p: "Some parts are loud. Switching regulators chop current on and off hundreds of thousands or millions of times a second; motor drivers slam amps around; clock lines and fast digital buses switch with sharp edges; a radio transmitter, by design, broadcasts. Other parts are delicate listeners: analog sensors, microphones, crystals, the input of a radio receiver and the antenna itself. Noise couples through shared ground copper, through electric fields between nearby traces, and through magnetic fields between loops. All three weaken quickly with distance. So the simplest noise filter ever invented is space: put the loud block in one region, the quiet block in another, and do not route quiet signals through the loud region."
          },
          {
            h: "Keep-outs: space you reserve",
            p: "Some areas must stay empty. A module's printed antenna needs a region free of copper on every layer, and ideally free of parts and metal nearby. A crystal prefers no other traces under it. Screw heads and their washers need clearance from copper so they cannot short anything. Connector shells and the area a plug occupies need room. Hot parts, like a regulator dissipating half a watt, should be away from temperature sensors and batteries. The Keep-out tool lets you draw a no-copper rectangle so the design-rule check guards the space for you, and antenna keep-outs appear automatically for modules with printed antennas. Reserve these areas before routing, because they are painful to clear afterwards."
          }
        ],
        keyIdeas: [
          "Loud: switching regulators, motor drivers, clocks, fast buses, transmitters.",
          "Sensitive: analog sensors, crystals, receivers and antennas.",
          "Distance is the cheapest noise filter; keep quiet signals out of loud regions.",
          "Reserve keep-out areas (antennas, crystals, screws, hot parts) before routing."
        ],
        widget: null,
        widgetIntro: ""
      },
      {
        id: "m04-l3",
        title: "Support parts hug their chip",
        sections: [
          {
            h: "A priority list for small parts",
            p: "Around every chip sits a crowd of little helpers, and not all of them are equally fussy about distance. At the top of the list are decoupling capacitors, especially the smallest-value ones, which must sit as close as possible to the power pins they serve; the next module explains why in detail. Then come parts on sensitive or fast nodes: a crystal and its capacitors, the capacitor that filters a reset or enable pin, feedback resistors of a regulator. Pull-up resistors on slow signals, LEDs and test points are relaxed and can go wherever there is room. When space is tight, satisfy the list from the top down. A pull-up 10 mm away will never notice; a decoupling capacitor 10 mm away is nearly useless."
          },
          {
            h: "The enable pin and the reset button",
            p: "Microcontroller modules such as the ESP32-S3-WROOM-1 have an enable pin, EN, that holds the chip in reset when low. A 10 kΩ resistor pulls it up to 3.3 V and a 1 µF capacitor to ground delays the release, so the supply settles before the chip starts. That capacitor also filters noise: if a noise spike couples onto a long, unfiltered EN trace, the chip resets at random. So the EN capacitor belongs close to the pin, while the reset button can sit at the board edge on a longer trace, because the capacitor near the pin cleans up whatever the trace picks up. The same logic applies to the BOOT button on IO0: it needs to be reachable, not close."
          },
          {
            h: "Using auto-place wisely",
            p: "Auto-place groups parts by their connections and keeps decoupling capacitors beside their chip. It is a great way to get from a scattered pile to a sensible first draft in a second. But it does not know where your enclosure's buttons are, which edge the cable should leave from, or where the antenna needs open air. Use it after you have placed and locked the fixed parts, then review every decision it made. Ask of each part: does it face its partner, is it on the right side of the chip, could it be closer, is it blocking a route that matters more? Treat automation as an assistant that drafts, not as a designer that decides."
          }
        ],
        keyIdeas: [
          "Smallest decoupling capacitors get the closest spot, then crystals and reset or enable filters.",
          "Pull-ups, LEDs and test points are relaxed about distance.",
          "The EN filter capacitor belongs at the pin; the reset button can be at the edge.",
          "Auto-place drafts a placement after fixed parts are locked; review every choice it makes."
        ],
        widget: "loopinductance",
        widgetIntro: "Slide the capacitor from 1 mm to 10 mm away from the chip pin and watch the loop inductance and impedance at 100 MHz. That number is why the small capacitor gets first pick of the space."
      }
    ],
    quiz: [
      {
        q: "You are starting a new layout. What should you place first?",
        options: [
          "The smallest resistors, because they are hardest to fit later",
          "The parts whose positions are fixed by the outside world, such as connectors, buttons, mounting holes and an edge antenna",
          "Whatever auto-place suggests, without changes",
          "The parts with the most pins, in the middle of the board"
        ],
        answer: 1,
        explain: "Mechanical and user-facing parts have no freedom: the enclosure, the cable and the user decide where they go. Placing and locking them first means everything else arranges around fixed points instead of being shuffled later."
      },
      {
        q: "Space is tight and two parts compete for the spot right next to a microcontroller's 3.3 V pin: a 100 nF decoupling capacitor and a 10 kΩ pull-up on an I²C line. Which should get it?",
        options: [
          "The pull-up, because I²C is a fast bus",
          "Either, it makes no difference",
          "The 100 nF capacitor, because its usefulness depends on a very short loop to the pin",
          "Neither; both should be at the board edge"
        ],
        answer: 2,
        explain: "A decoupling capacitor's effectiveness falls quickly with distance because the connecting loop adds inductance. A pull-up on a slow bus works the same whether it is 2 mm or 20 mm away."
      },
      {
        q: "A sensor board resets at random whenever a nearby motor starts. The EN pin's 1 µF capacitor sits 25 mm away next to the reset button. What is the likely fix?",
        options: [
          "Move the capacitor right next to the EN pin so noise picked up along the long trace is filtered at the chip",
          "Remove the capacitor entirely",
          "Make the EN trace longer",
          "Move the reset button closer to the motor"
        ],
        answer: 0,
        explain: "With the capacitor far away, the long EN trace between it and the pin is unfiltered and acts as an antenna for the motor's noise. Moving the capacitor to the pin filters noise where it matters; the button can stay at the edge."
      },
      {
        q: "Which arrangement shows good signal flow?",
        options: [
          "Power input in the middle, sensors scattered in the corners, radio next to the power input",
          "Power enters at one end, is regulated, feeds the processor, which connects to sensors and an antenna toward the far end",
          "All parts in one tight cluster regardless of function",
          "Parts sorted by size, largest on the left"
        ],
        answer: 1,
        explain: "Arranging function blocks in the order signals and power travel keeps connections short and avoids crossings, and it makes the layout easy to understand and debug."
      },
      {
        q: "What is the safest way to use auto-place?",
        options: [
          "Run it first and never change the result",
          "Never use it",
          "Place and lock fixed parts first, run it to draft the rest, then review and adjust each part",
          "Run it after routing to tidy things up"
        ],
        answer: 2,
        explain: "Auto-place understands connections but not your enclosure, user or antenna needs. Locking fixed parts first and reviewing afterwards combines its speed with your judgement. Running it after routing would scramble your traces."
      }
    ],
    project: {
      title: "Build it: a tidy microcontroller board",
      brief: "This board carries an ESP32-S3-WROOM-1 module, a dual-core processor with Wi-Fi and Bluetooth and a printed antenna, plus its essential helpers: a 22 µF bulk capacitor and a 100 nF decoupling capacitor on 3.3 V, the EN pull-up and filter capacitor, and BOOT and RESET buttons. You will place it the way a professional would: fixed parts first, the module oriented with its antenna at an edge, and every support part ranked by how fussy it is about distance. The goals measure how close the critical capacitors are to their pins.",
      starter: "mcu",
      steps: [
        "Confirm the Board panel: 32 × 40 mm, 2 layers, 1.6 mm, 1 oz, JLCPCB standard preset.",
        "Drag U1 to the top of the board, rotated so its antenna end faces the top edge and sits flush with it. The antenna keep-out appears automatically; nothing may enter it. Lock U1.",
        "Drag J1 (power pads) to the bottom edge and lock it.",
        "Place SW2 (RESET) and SW1 (BOOT) along the bottom or a side edge where fingers can reach them, and lock both.",
        "Tap the 3V3 net to highlight it and find U1's 3V3 pin. On the WROOM-1 it sits beside the EN pin near the antenna end of one long side.",
        "Place C2 (100 nF) so its 3V3 pad is within 2 mm of that pin. Place C1 (22 µF) just beyond it, within 4 mm.",
        "Place C3 (1 µF) so its EN pad is within 3 mm of U1's EN pin, with R1 (10 kΩ) beside it toward the 3V3 net.",
        "Use Measure to check the distances; the goals use the capacitor's pad on that net and the module's pin.",
        "Route 3V3 at 0.5 mm on Top from J1 to C1, C2 and U1's 3V3 pin, so current passes the capacitors on its way in. Route EN, IO0 and the button lines at 0.25 mm.",
        "Route ground with short stubs and vias, then Pour GND on the bottom layer and run Stitch vias.",
        "Run Check and fix any errors; keep the antenna keep-out clear of all copper."
      ],
      goals: [
        { type: "near", a: "C2", b: "U1", pin: "3V3", max: 2, label: "C2 (100 nF) within 2 mm of U1's 3V3 pin" },
        { type: "near", a: "C1", b: "U1", pin: "3V3", max: 4, label: "C1 (22 µF) within 4 mm of U1's 3V3 pin" },
        { type: "near", a: "C3", b: "U1", pin: "EN", max: 3, label: "C3 (1 µF) within 3 mm of U1's EN pin" },
        { type: "routed", label: "Every connection is routed" },
        { type: "drc", level: "error", label: "No DRC errors" }
      ],
      hints: [
        "If a near goal stays red, rotate the capacitor so the pad on the right net faces the pin; turning it 90° can shave a millimetre or more.",
        "The module pads are on its edge, so capacitors can sit just outside the module outline right beside the pin. Do not place them under the module body.",
        "If C1 and C2 compete for space, give C2 the closer spot and let C1 sit right behind it on the same 3V3 trace.",
        "Antenna keep-out errors mean copper or a part is inside the reserved region; move it out rather than shrinking the keep-out.",
        "If routing the buttons is awkward, rotate them so their pads face the module rather than the edge."
      ],
      reflection: "If this board had to fit a case with the USB cable leaving from the left side, what would you move first, and which parts would follow?"
    },
    reference: ["pcb-placement-strategy", "pcb-decoupling-layout", "rf-antenna-placement", "esp32-s3-module", "pcb-design-review"]
  },

  // ───────────────────────────────────────────────────────────── Module 5
  {
    id: "m05-decoupling",
    num: 5,
    title: "Decoupling capacitors in layout",
    level: "Core layout",
    minutes: 40,
    summary: "A chip draws current in sudden gulps that the distant power supply cannot deliver in time. Decoupling capacitors are the local reservoirs, and their layout matters more than their value. Learn why inductance is the enemy and how to place and connect capacitors so they actually work.",
    objectives: [
      "Explain why fast chips need local charge reservoirs",
      "Describe a real capacitor as capacitance plus resistance plus inductance, and find its self-resonant frequency",
      "Estimate how trace length and vias add loop inductance and impedance",
      "Apply placement rules: smallest value closest, short fat connections, vias at the pads",
      "Lay out the decoupling for a Bluetooth chip and meet distance goals"
    ],
    lessons: [
      {
        id: "m05-l1",
        title: "Reservoirs next to the chip",
        sections: [
          {
            h: "Current in gulps",
            p: "A digital chip does not draw a smooth current. Every clock tick, millions of tiny transistors switch at once and gulp charge for a nanosecond or so; a radio chip adds bursts of tens of milliamps when it transmits. The regulator may be only a few centimetres away, but the trace and its return form a loop with inductance, and inductance resists sudden changes in current, like a long, heavy pipe that cannot start flowing instantly. During the gulp, the voltage at the chip sags. A decoupling capacitor is a small reservoir parked right at the chip's power pin. Picture a glass of water on your desk versus walking to the kitchen tap: the glass covers the sudden thirst, and the tap refills the glass at leisure."
          },
          {
            h: "Bulk and local",
            p: "Decoupling usually comes in tiers. Local capacitors, typically 100 nF in a small 0402 or 0603 package, sit at each power pin and answer the fastest demands. A bulk capacitor, often 4.7 to 22 µF, sits nearby and refills the local ones over slightly longer times, covering bursts like a radio packet. The regulator, further away, refills the bulk capacitor. Each tier covers a different time scale, or equivalently a different frequency range. Engineers describe the goal as keeping the power rail's impedance low across all frequencies the chip uses: low impedance means current can be supplied without much voltage change. Datasheets usually specify exactly which capacitors each pin needs; follow them, then lay them out carefully."
          }
        ],
        keyIdeas: [
          "Chips draw current in nanosecond gulps that a distant supply cannot deliver through trace inductance.",
          "A decoupling capacitor is a local reservoir that supplies those gulps.",
          "Local 100 nF capacitors handle the fastest demands; bulk 4.7–22 µF capacitors refill them.",
          "The aim is low power-rail impedance across the chip's frequency range."
        ],
        widget: "decap",
        widgetIntro: "Build a small bank for one chip: start with a single 100 nF capacitor, then add a bulk capacitor, and notice which frequency range each one covers."
      },
      {
        id: "m05-l2",
        title: "Inductance is the enemy",
        sections: [
          {
            h: "A real capacitor is not ideal",
            p: "A real capacitor is a capacitance in series with a small resistance (ESR) and a small inductance (ESL), the inductance of its own body and terminals, roughly 0.3 to 1 nH depending on package size. At low frequency the capacitance dominates and its impedance falls as frequency rises. At some frequency the falling capacitive part and the rising inductive part cancel: this is the self-resonant frequency, f = 1 / (2π √(LC)). For 100 nF with 1 nH of total loop inductance, that is about 16 MHz. Above it, the capacitor behaves more and more like an inductor. Here is the key insight: the inductance that counts is not just the part's own ESL, but the whole loop from chip pin, through the capacitor, to ground and back."
          },
          {
            h: "Millimetres become nanohenries",
            p: "Every millimetre of trace in the decoupling loop adds roughly 0.5 to 1 nH, and each via adds about 0.5 to 1 nH through a 1.6 mm board. At 100 MHz, 1 nH has an impedance of 2π × 100 MHz × 1 nH ≈ 0.63 Ω. A capacitor connected by 5 mm of thin trace and a lonely via can easily present 5 to 6 nH, about 3.5 Ω, at 100 MHz; the same capacitor tucked against the pin with a via right at its ground pad might present 1.5 nH, under 1 Ω. Changing the capacitor's value would barely move those numbers. Shortening the loop moves them a lot. This is why layout guides obsess over distance and why smaller packages, with lower ESL, are preferred for the closest capacitors."
          }
        ],
        keyIdeas: [
          "A real capacitor has ESR and ESL; above its self-resonant frequency it acts like an inductor.",
          "100 nF with 1 nH resonates near 16 MHz.",
          "Each millimetre of trace and each via adds roughly 0.5–1 nH to the loop.",
          "At high frequency, shortening the loop beats changing the capacitor's value."
        ],
        widget: "loopinductance",
        widgetIntro: "Move the capacitor from right beside the pin to 8 mm away and read the impedance at 100 MHz. Then imagine adding a via in the path: each one costs about as much as another millimetre or so of trace."
      },
      {
        id: "m05-l3",
        title: "Placing and connecting decoupling",
        sections: [
          {
            h: "Smallest closest, one per pin",
            p: "When a chip has several power pins, give each one its own local capacitor. Put the smallest-value, smallest-package capacitor closest, because it handles the highest frequencies, where inductance hurts most. Larger values can sit a little further back. Put capacitors on the same side as the chip whenever possible; a capacitor on the far side of the board adds two vias and the board thickness to the loop. If a chip has a ground pad underneath, as QFN packages such as the nRF52832 do, that exposed pad is its main ground connection, so fill it with several vias to the ground plane: they are the return half of every decoupling loop."
          },
          {
            h: "Make the current pass through the pad",
            p: "Route the supply so it arrives at the capacitor's pad first and then continues to the chip's pin, rather than running straight to the pin with the capacitor hanging off a side branch. That way the capacitor sits directly in the current's path, with no extra stub between it and the pin. Keep the connection from capacitor to pin short and reasonably wide, 0.3 mm or more where the pad allows. For the ground side, drop a via right at the capacitor's ground pad, within half a millimetre, so the return reaches the plane immediately. When feeding power from a plane, put that via at the capacitor's power pad too, and keep the two vias close together: the loop between them is as small as it can be."
          },
          {
            h: "Common decoupling mistakes",
            p: "A few traps catch almost everyone once. A neat row of capacitors lined up a centimetre away from the chip looks tidy but performs poorly. A thin 0.15 mm neck between capacitor and pin wastes the capacitor's low ESL. A ground connection that wanders around the chip before reaching a via enlarges the loop. Sharing one via between several capacitors makes them fight over the same inductance. And trusting a bigger value to fix a noisy rail often disappoints, because at the troublesome frequency the capacitor is already behaving like an inductor. When in doubt, check the datasheet's reference layout: chip makers publish them because they know these traps."
          }
        ],
        keyIdeas: [
          "One local capacitor per power pin; the smallest value and package goes closest.",
          "Keep capacitors on the chip's side and fill exposed ground pads with vias.",
          "Route power through the capacitor's pad to the pin, and put the ground via right at the capacitor's ground pad.",
          "A tidy row of distant capacitors and thin necks are classic mistakes."
        ],
        widget: null,
        widgetIntro: ""
      }
    ],
    quiz: [
      {
        q: "Why does a 100 nF capacitor 10 mm from a chip do much less at 100 MHz than the same capacitor 1 mm away?",
        options: [
          "Capacitance drops with distance",
          "The capacitor runs hotter further away",
          "The chip cannot see capacitors more than 5 mm away",
          "The longer connection adds inductance, and at 100 MHz that inductance's impedance swamps the capacitor's benefit"
        ],
        answer: 3,
        explain: "The capacitance is unchanged, but each millimetre adds roughly 0.5–1 nH. At 100 MHz, several nanohenries mean several ohms, so the chip sees a poor reservoir. Distance turns a capacitor into an inductor in practice."
      },
      {
        q: "A 100 nF capacitor and its connections have about 1 nH of loop inductance. Above roughly what frequency does it start behaving more like an inductor?",
        options: ["160 kHz", "1.6 MHz", "16 MHz", "1.6 GHz"],
        answer: 2,
        explain: "Self-resonance is f = 1 / (2π √(LC)) = 1 / (2π √(1 nH × 100 nF)) ≈ 16 MHz. Below it the part is capacitive; above it, inductive. That is why loop inductance, not value, sets high-frequency performance."
      },
      {
        q: "A rail is noisy at 150 MHz. A colleague swaps the 100 nF capacitor for 10 µF in the same place. What is the most likely result?",
        options: [
          "The noise disappears because 10 µF is 100 times bigger",
          "Little improvement, because at 150 MHz both capacitors are limited by loop inductance; a shorter loop would help more",
          "The chip is damaged by too much capacitance",
          "The noise moves to a lower frequency and doubles"
        ],
        answer: 1,
        explain: "At 150 MHz both capacitors are past self-resonance and their impedance is set mainly by ESL and connection inductance. Larger packages often have more ESL, so the swap can even make things slightly worse. Moving closer and adding a via at the pad attacks the real problem."
      },
      {
        q: "Which connection is best for a decoupling capacitor serving a power pin?",
        options: [
          "Supply trace goes straight to the pin; the capacitor connects via a 5 mm side branch",
          "Supply trace arrives at the capacitor pad, continues a short wide path to the pin, with a ground via right at the capacitor's ground pad",
          "Capacitor on the far side of the board, connected through one via shared with three other capacitors",
          "Capacitor placed anywhere on the board, since the ground plane connects everything"
        ],
        answer: 1,
        explain: "Putting the capacitor directly in the current path with a short link to the pin, and dropping its ground via at the pad, gives the smallest loop. Side branches, far-side placement and shared vias all add inductance."
      },
      {
        q: "A QFN chip has an exposed ground pad underneath. What should you do with it?",
        options: [
          "Leave it unsoldered to save space",
          "Connect it with a single thin trace to the nearest ground pin",
          "Fill it with several vias to the ground plane, since it is the chip's main ground and the return for its decoupling loops",
          "Cover it with solder mask"
        ],
        answer: 2,
        explain: "The exposed pad usually carries most of the chip's ground current and heat. Several vias tie it firmly to the plane, keeping every decoupling loop short and the chip cool."
      }
    ],
    project: {
      title: "Build it: decoupling a Bluetooth chip",
      brief: "The nRF52832 is a Bluetooth Low Energy system-on-chip in a 6 × 6 mm QFN package. Its supply pins need a 100 nF capacitor tucked against them and a 4.7 µF bulk capacitor nearby, while its 32 MHz crystal sits in another corner (you will perfect the crystal in Module 7). Your job is to place and connect the decoupling so the loops are tiny: capacitor pads within millimetres of the VDD pins, ground vias right at the pads, and a solid ground pour beneath the chip that every loop can return through.",
      starter: "crystal",
      steps: [
        "Confirm the Board panel: 22 × 22 mm, 2 layers, 1.6 mm, 1 oz, JLCPCB standard preset.",
        "Place U1 near the centre and lock it. Place J1 (power pads) at one edge.",
        "Tap the VDD net to highlight U1's VDD pins. Choose the VDD pin nearest J1 as the entry point.",
        "Place C3 (100 nF) on the top side with its VDD pad within 2 mm of that VDD pin, rotated so the pad faces the pin.",
        "Place C4 (4.7 µF) just behind C3, with its VDD pad within 5 mm of the same pin.",
        "Place Y1 near U1's XC1 and XC2 pins with C1 and C2 beside it. Keep them out of the path between J1 and the decoupling capacitors.",
        "Set width 0.4 mm on Top and route VDD from J1 to C4, then to C3, then a short link to U1's VDD pin, so current passes through the capacitor pads on the way in. Connect U1's other VDD pins on top as directly as you can.",
        "At the ground pad of C3 and of C4 draw a tiny stub and drop a via within about half a millimetre. Add vias at U1's ground connection as well.",
        "Route XC1 and XC2 between U1, Y1, C1 and C2 at 0.2 mm, keeping them short.",
        "Pour GND on the bottom layer. Optionally pour GND on top too, then run Stitch vias.",
        "Run Check. Fix decoupling-too-far warnings by nudging capacitors closer, and clear every error."
      ],
      goals: [
        { type: "near", a: "C3", b: "U1", pin: "VDD", max: 2, label: "C3 (100 nF) within 2 mm of a U1 VDD pin" },
        { type: "near", a: "C4", b: "U1", pin: "VDD", max: 5, label: "C4 (4.7 µF) within 5 mm of a U1 VDD pin" },
        { type: "pour", net: "GND", layer: "bottom", label: "Ground poured on the bottom layer" },
        { type: "routed", label: "Every connection is routed" },
        { type: "drc", level: "error", label: "No DRC errors" }
      ],
      hints: [
        "The near goal measures from the capacitor's VDD pad to the nearest U1 VDD pin. Rotate the capacitor so that pad, not its ground pad, faces the chip.",
        "QFN pins are on the package edge. Place the capacitor just outside the outline, right in front of the pin, not under the chip.",
        "If the 100 nF and 4.7 µF fight for one spot, the 100 nF wins; the bulk capacitor can be a few millimetres back on the same trace.",
        "Clearance errors near the QFN usually come from a trace too wide for the 0.4 mm pin pitch. Neck down to 0.2 mm for the last fraction of a millimetre into the pin.",
        "If ground pads show unrouted, make sure each has a via or a direct connection to a ground pour."
      ],
      reflection: "Use the loop inductance tool to estimate your C3 loop: how many millimetres of trace and how many vias does current pass through? What single change would shrink it most?"
    },
    reference: ["pcb-decoupling-layout", "theory-decoupling", "capacitor", "theory-resonance", "nrf52-ble-soc", "pcb-power-layout"]
  },

  // ───────────────────────────────────────────────────────────── Module 6
  {
    id: "m06-signals",
    num: 6,
    title: "Signals that travel",
    level: "Core layout",
    minutes: 50,
    summary: "At some point a trace stops being a simple wire and becomes a path a wave must travel. Learn how rise time decides when that happens, what impedance a signal feels, how neighbours whisper to each other through crosstalk, and how differential pairs such as USB stay clean.",
    objectives: [
      "Explain why edge speed, not clock frequency, decides how fast a signal really is",
      "Judge when a trace is electrically long and needs transmission-line care",
      "Describe characteristic impedance and how width, height and εr set it",
      "Reduce crosstalk with spacing, a close ground plane and short parallel runs",
      "Route a USB differential pair through ESD protection with matched lengths"
    ],
    lessons: [
      {
        id: "m06-l1",
        title: "Edges, not frequencies",
        sections: [
          {
            h: "Sharp edges hide high frequencies",
            p: "A 1 MHz clock sounds slow, and in one sense it is: a million ticks a second. But what matters for layout is how fast each edge rises, from low to high, its rise time. A perfectly square wave is, mathematically, a sum of sine waves at many frequencies; the sharper the edge, the higher those frequencies reach. A handy estimate of the highest important frequency is 0.35 divided by the rise time. A modern chip pin with a 1 ns edge therefore carries energy up to about 350 MHz, even when it toggles only once a second. Think of it like sound: a gentle hum is all low notes, but a sharp clap contains a hiss of high frequencies. Your board must handle the clap, not the hum."
          },
          {
            h: "When a wire becomes a transmission line",
            p: "Signals on FR-4 travel at about 15 to 17 cm per nanosecond. If a 1 ns edge launches down a 2 cm trace, the whole trace changes voltage almost together, and the trace behaves like a simple wire. If the trace is 30 cm long, the edge is a travelling wave, a ripple running down the trace, and what happens when it reaches the end matters: it can bounce back. A common rule says a trace becomes electrically long when it is longer than about one sixth of the distance the edge travels during its rise time; for 1 ns that is roughly 2.5 cm. For radio signals the equivalent rule is a tenth of a wavelength. At 2.4 GHz that is only about 6 mm on FR-4, which is why every radio trace is treated as a transmission line."
          }
        ],
        keyIdeas: [
          "Rise time, not clock rate, sets a signal's highest important frequency: about 0.35 ÷ rise time.",
          "Signals travel about 15–17 cm per nanosecond on FR-4.",
          "A trace is electrically long above roughly one sixth of the rise-time distance, or a tenth of a wavelength.",
          "At 2.4 GHz, λ/10 on FR-4 is only about 6 mm, so RF traces are always transmission lines."
        ],
        widget: "wavelength",
        widgetIntro: "Enter 2.4 GHz and compare the wavelength in air with the wavelength on FR-4, then read the electrically-long length. Try 12 MHz too, and see how much slack slower signals have."
      },
      {
        id: "m06-l2",
        title: "Impedance: what the signal feels",
        sections: [
          {
            h: "Characteristic impedance",
            p: "As an edge travels down a trace, it is constantly charging the small capacitance between the trace and the ground plane just ahead of it, while the trace's inductance resists the change in current. The ratio between the voltage of the wave and the current it needs is fixed by the trace's geometry and is called the characteristic impedance, Z0, measured in ohms. It is not a resistance you could measure with a meter; it is what the wave feels as it travels. A wider trace, or one closer to its ground plane, has more capacitance per millimetre and lower impedance. A narrower trace, or one higher above ground, has higher impedance. The board material's εr matters too: higher εr means more capacitance and lower impedance."
          },
          {
            h: "Reflections: when the rope changes",
            p: "Tie a light rope to a heavy rope and flick a wave down the light one. At the knot, part of the wave carries on and part bounces back. Signals do the same whenever the impedance changes: at a narrowed trace, a via, a connector or a chip input that does not match. The reflected part travels back, adds to later edges, and causes ringing, overshoot or false clock edges. In radio, reflected power is power that never reaches the antenna. That is why fast and radio traces are designed for a specific impedance: 50 Ω is the radio standard, and differential pairs such as USB aim for 90 Ω between the two lines. Consistent impedance along the whole path means few reflections."
          },
          {
            h: "Making 50 Ω on a real board",
            p: "On a two-layer 1.6 mm FR-4 board, a plain microstrip, a trace with ground only on the far side, needs to be about 3 mm wide for 50 Ω because the ground is 1.5 mm away. That is wider than most chip pads. Two common answers exist. Coplanar waveguide with ground, CPWG, adds ground pour on the same layer beside the trace with a small gap; the nearby ground pulls the impedance down, so about 1 mm of trace with a 0.2 mm gap can reach 50 Ω on a two-layer board. Or use four layers: with ground only about 0.2 mm below the top layer, a 50 Ω microstrip is only about 0.35 mm wide. The impedance tool computes all of these, and the designer's info bar shows Z0 when you tap an RF net."
          }
        ],
        keyIdeas: [
          "Characteristic impedance Z0 is the voltage-to-current ratio a travelling wave feels, set by geometry and εr.",
          "Wider or lower traces have lower impedance; narrower or higher traces have higher impedance.",
          "Impedance changes reflect part of the wave, causing ringing or lost radio power.",
          "50 Ω on 2-layer 1.6 mm FR-4 needs about 3 mm microstrip, or about 1 mm as CPWG; on 4 layers about 0.35 mm."
        ],
        widget: "impedance",
        widgetIntro: "Find the 50 Ω width for microstrip with a 1.5 mm height, then switch to CPWG with a 0.2 mm gap and to a 0.2 mm height. Notice how ground nearby shrinks the required width."
      },
      {
        id: "m06-l3",
        title: "Crosstalk and differential pairs",
        sections: [
          {
            h: "Neighbours that whisper",
            p: "Two traces running side by side share electric and magnetic fields. A fast edge on one, the aggressor, induces a small copy on the other, the victim. This crosstalk grows with the length they run in parallel and shrinks rapidly with spacing; a close ground plane helps a lot, because it pulls each trace's fields down toward itself. A rough model says coupling falls roughly as 1 / (1 + (s/h)²), where s is the spacing and h the height above the plane. The classic 3W rule says the centre-to-centre spacing of two traces should be at least three times the trace width to keep coupling modest. Where traces on two layers must cross, cross at right angles: the overlap is tiny and so is the coupling."
          },
          {
            h: "Differential pairs: two wires, one message",
            p: "A differential pair carries one signal on two traces as mirror images: when one goes up, the other goes down, and the receiver looks only at the difference. Noise that couples onto both traces equally, called common-mode noise, cancels in the subtraction. The opposite currents also cancel each other's fields at a distance, so the pair radiates little. For this magic to work, the two traces must be twins: same width, same spacing all the way, same length, and they should travel together, turning the same corners and passing through vias together. If one trace is longer, its half of the signal arrives late, and part of the difference turns into common-mode noise that can radiate. Length mismatches are fixed with small wiggles on the shorter trace, close to where the mismatch was created."
          }
        ],
        keyIdeas: [
          "Crosstalk grows with parallel length and falls quickly with spacing and with a close ground plane.",
          "The 3W rule: keep trace centres at least three widths apart; cross other layers at right angles.",
          "Differential pairs send mirror-image signals; common-mode noise cancels at the receiver.",
          "Pair traces must match in width, spacing and length and travel together."
        ],
        widget: "crosstalk",
        widgetIntro: "Set two 0.2 mm traces 20 mm long, then increase the spacing from 0.2 mm to 0.6 mm and lower the height above the plane. Watch how fast the coupling falls."
      },
      {
        id: "m06-l4",
        title: "USB on a small board",
        sections: [
          {
            h: "Which USB are you routing?",
            p: "USB 2.0 has speeds of 1.5 Mbit/s (low), 12 Mbit/s (full) and 480 Mbit/s (high). The ESP32-S3's built-in USB runs at full speed, 12 Mbit/s, with edges of several nanoseconds, so on a 30 mm board the D+ and D− traces are electrically short and forgiving. High-speed USB, on other chips, has edges under a nanosecond and wants a true 90 Ω differential pair, with design guides typically asking for the two lines to match within about a millimetre. Here is the practical approach: route every USB pair as if it were high speed. The habits cost nothing at 12 Mbit/s and become essential the day you move to a faster chip. Note that 90 Ω on a two-layer 1.6 mm board needs surprisingly wide traces, so for full-speed USB a well-matched 0.25 to 0.3 mm pair is perfectly fine."
          },
          {
            h: "Connector, ESD chip, then the processor",
            p: "A USB-C receptacle has two D+ pads and two D− pads so the plug works either way up. Join each pair right at the connector with short links. Then the lines should pass through an ESD protection chip, such as the USBLC6-2SC6, before going anywhere else. Static from a finger can reach 8 kV; the ESD chip diverts that surge to ground in nanoseconds, but only if it meets the surge first. So place the ESD chip within a few millimetres of the connector, route the data lines straight through its pads rather than off a side branch, and give its ground pin a short path to the plane with vias. Keep the pair over unbroken ground all the way to the processor, and avoid running it next to clocks or switching regulators."
          }
        ],
        keyIdeas: [
          "ESP32-S3 USB is full speed (12 Mbit/s): forgiving, but route it like high speed anyway.",
          "USB-C has duplicate D+ and D− pads; join them right at the connector.",
          "Place the ESD chip within a few millimetres of the connector and route the lines through its pads.",
          "Keep the pair matched, together, and over unbroken ground."
        ],
        widget: null,
        widgetIntro: ""
      }
    ],
    quiz: [
      {
        q: "A sensor's interrupt line toggles only once a second, but the chip's output has a 1 ns rise time. What frequencies must the layout handle?",
        options: [
          "Only 1 Hz, since that is how often it toggles",
          "Up to about 350 MHz, because the sharp edges contain high-frequency energy",
          "Exactly 1 GHz",
          "None; slow signals have no frequency content"
        ],
        answer: 1,
        explain: "Edge speed, not repetition rate, sets the high-frequency content: about 0.35 ÷ 1 ns ≈ 350 MHz. A rarely toggling line can still ring, couple and radiate at each edge."
      },
      {
        q: "You make a 50 Ω RF trace narrower for a few millimetres to squeeze past a part. What happens?",
        options: [
          "Its impedance rises in that section, so part of the signal reflects there",
          "Its impedance falls, which improves the match",
          "Nothing, because impedance only depends on length",
          "The signal speeds up and arrives early, improving range"
        ],
        answer: 0,
        explain: "Narrower means less capacitance to ground and higher impedance. The change is a discontinuity, like a knot between two ropes, and some energy bounces back instead of reaching the antenna."
      },
      {
        q: "Two 0.2 mm traces run side by side for 30 mm with a 0.2 mm gap and suffer crosstalk. Which change helps most?",
        options: [
          "Make both traces wider while keeping the same gap",
          "Increase the spacing to follow the 3W rule and shorten the parallel run, keeping a solid ground plane close below",
          "Remove the ground plane under them",
          "Route them on top of each other on adjacent layers"
        ],
        answer: 1,
        explain: "Coupling falls fast with spacing, grows with parallel length and is reduced by a close plane. Removing the plane or stacking traces on adjacent layers increases coupling; widening with the same gap does little."
      },
      {
        q: "Why does a length mismatch in a differential pair cause trouble?",
        options: [
          "The longer trace has more resistance and overheats",
          "The receiver only reads the shorter trace",
          "It changes the colour of the solder mask",
          "One half of the signal arrives late, so part of the signal becomes common-mode noise that is not cancelled and can radiate"
        ],
        answer: 3,
        explain: "A pair works because the two halves are exact mirrors. Skew breaks the symmetry: for a moment both lines move together, which is common-mode, and that part neither cancels at the receiver nor stays quiet electromagnetically."
      },
      {
        q: "Where should the USB ESD protection chip go?",
        options: [
          "Next to the processor, so it protects the most expensive part",
          "Anywhere, as long as it is connected",
          "Within a few millimetres of the USB connector, with the data lines passing straight through its pads and a short ground connection",
          "On a side branch off the data lines, 15 mm from the connector"
        ],
        answer: 2,
        explain: "A static surge enters at the connector and must be diverted before it travels across the board and couples into other traces. Near the processor is too late, and a side branch adds inductance that slows the clamp."
      },
      {
        q: "On a two-layer 1.6 mm FR-4 board, why is CPWG popular for 50 Ω radio traces?",
        options: [
          "Ground beside the trace lowers impedance, so 50 Ω needs about 1 mm of trace instead of about 3 mm",
          "It makes the trace invisible to the ground plane",
          "It doubles the signal's speed",
          "It removes the need for a ground plane on the bottom"
        ],
        answer: 0,
        explain: "With ground 1.5 mm away, plain microstrip needs about 3 mm for 50 Ω, wider than chip pads. Same-layer ground with a small gap adds capacitance, bringing the width down to around 1 mm. The bottom ground is still needed."
      }
    ],
    project: {
      title: "Build it: a clean USB data path",
      brief: "This board connects a USB-C receptacle to an ESP32-S3 module's built-in USB, through a USBLC6-2SC6 ESD protection chip. You will place the protection where it can do its job, join the connector's duplicate data pads, and route USB_DP and USB_DM as a true pair: side by side, same width, over unbroken ground, with lengths matched within half a millimetre. At 12 Mbit/s the board would probably work even if sloppy; the point is to build habits that will still work at 480 Mbit/s and beyond.",
      starter: "usb",
      steps: [
        "Confirm the Board panel: 34 × 34 mm, 2 layers, 1.6 mm, 1 oz, JLCPCB standard preset.",
        "Drag J1 (USB-C) to the bottom edge with its opening facing out, and lock it. Place R1 and R2 beside its CC pins and C1 beside its VBUS pins.",
        "Place U2 (ESD) directly behind J1, its centre within 6 mm of J1's centre, rotated so its data pads line up with the connector's D+ and D− pads.",
        "Place U1 at the top of the board with its antenna end at the top edge, rotated so IO19 and IO20 face down toward U2. Lock U1. Place J2 (power pads) at a side edge.",
        "Join J1's two USB_DP pads with a short link right at the connector, and its two USB_DM pads the same way. If the links must cross, take one under on the Bottom layer for the shortest possible hop.",
        "Set width 0.25 mm and layer Top. Route USB_DP from J1 through U2's D+ pads to U1's IO20, then route USB_DM right beside it, about 0.2 mm apart, from J1 through U2 to IO19.",
        "Keep the two traces together around every corner and do not let anything route between them. Avoid vias in the pair after the connector.",
        "Tap USB_DP and read its length in the info bar, then tap USB_DM. If they differ by more than 0.5 mm, add a small wiggle to the shorter trace near the end where the mismatch arises.",
        "Route VBUS at 0.5 mm through C1 to U2's VBUS pin. Route CC1 and CC2 to R1 and R2 at 0.2 mm, and 3V3 from J2 to U1 at 0.5 mm.",
        "Give U2's ground pin a short stub and two vias. Pour GND on the bottom and check that the pour is unbroken under the whole USB pair.",
        "Run Check and fix every error."
      ],
      goals: [
        { type: "routed", label: "Every connection is routed" },
        { type: "lengthMatch", a: "USB_DP", b: "USB_DM", maxDiff: 0.5, label: "USB_DP and USB_DM lengths within 0.5 mm" },
        { type: "near", a: "U2", b: "J1", max: 6, label: "ESD chip U2 within 6 mm of the USB connector" },
        { type: "drc", level: "error", label: "No DRC errors" }
      ],
      hints: [
        "The length goal compares the total routed length of each net, including the links between the connector's duplicate pads. Keep those two links the same shape.",
        "Mismatch usually comes from corners: the outer trace of a turn is longer. Alternating left and right turns balances it naturally.",
        "To add length, route the shorter trace with a few shallow zig-zags using extra corners; keep the bumps small and close to the source of the mismatch.",
        "If the near goal fails, measure centre to centre with Measure; slide U2 straight toward J1 and rotate it rather than leaving it diagonal.",
        "Clearance errors inside the pair mean the gap is under the fab minimum. Keep at least 0.15–0.2 mm between the two traces."
      ],
      reflection: "If this board used a high-speed USB chip at 480 Mbit/s, what would you change first: trace width, stackup, or lengths? Try the impedance tool to see what 90 Ω differential would need on two and on four layers."
    },
    reference: ["pcb-signal-integrity", "pcb-controlled-impedance", "pcb-crosstalk", "pcb-usb-high-speed", "pcb-esd-connectors", "usb-esd-protection"]
  },

  // ───────────────────────────────────────────────────────────── Module 7
  {
    id: "m07-clocks-and-crystals",
    num: 7,
    title: "Clocks and crystals",
    level: "Core layout",
    minutes: 40,
    summary: "A crystal is a tiny tuning fork that keeps time for your whole circuit, and for a radio it decides whether two devices can even hear each other. Learn how a crystal oscillator works, how to choose its load capacitors, and how to lay it out so it starts every time and stays on frequency.",
    objectives: [
      "Explain how a quartz crystal and a chip's amplifier form a Pierce oscillator",
      "Calculate load capacitors from the crystal's specified load capacitance and stray capacitance",
      "Describe drive level and start-up margin and why they matter for reliability",
      "Apply crystal layout rules: close, short, symmetric, guarded, nothing underneath",
      "Lay out a 32 MHz crystal for a Bluetooth chip and meet its placement goals"
    ],
    lessons: [
      {
        id: "m07-l1",
        title: "A tuning fork in a can",
        sections: [
          {
            h: "Quartz that rings",
            p: "Quartz is piezoelectric: squeeze it and a voltage appears across it; apply a voltage and it flexes. Cut a thin slab precisely and it has a natural vibration, like a tuning fork, at a frequency set by its size and shape. It rings with astonishing purity: its quality factor, Q, a measure of how long it keeps ringing after being struck, is tens of thousands or more, while a typical circuit of capacitors and coils manages perhaps a hundred. That purity is why almost every digital device, from a watch to a phone, keeps time with a crystal. A 32 MHz crystal sets the radio frequency of a Bluetooth chip; a 32.768 kHz crystal, a frequency that divides by two exactly 15 times down to one tick per second, keeps a low-power clock running while the chip sleeps."
          },
          {
            h: "The Pierce oscillator",
            p: "A crystal does not ring by itself; it needs something to keep pushing it, like a child on a swing. Inside the microcontroller is an inverting amplifier connected between two pins, here called XC1 and XC2. The crystal connects across those pins, and each pin has a small capacitor to ground. Together they form a Pierce oscillator: the amplifier's output drives the crystal, the crystal and capacitors shift the signal so it arrives back at the input in step, and the loop sustains itself at the crystal's frequency. At power-up the loop starts from random electrical noise and builds up over a fraction of a millisecond to a few milliseconds. Everything that weakens the loop, such as too much capacitance, leakage or noise, makes start-up slower or less certain."
          },
          {
            h: "Why accuracy matters for radios",
            p: "Crystal accuracy is quoted in parts per million, ppm. Bluetooth Low Energy allows each device's radio frequency to be off by no more than about ±50 ppm, and Nordic recommends a 32 MHz crystal with about ±40 ppm total for the nRF52832. At 2.4 GHz, 40 ppm is about 96 kHz. If the crystal runs off frequency, the radio transmits off channel, and the other device hears a weaker signal or nothing at all. The tricky part is that a small layout mistake, such as wrong capacitors or extra trace capacitance, can pull the frequency by tens of ppm without stopping the oscillator, so the board seems to work but has short range or dropped connections."
          }
        ],
        keyIdeas: [
          "Quartz is piezoelectric and rings with very high Q at a frequency set by its cut.",
          "The chip's amplifier, the crystal and two capacitors form a Pierce oscillator.",
          "Start-up builds from noise; anything that weakens the loop slows or prevents it.",
          "Radios need ppm accuracy; layout errors can pull frequency without stopping the oscillator."
        ],
        widget: null,
        widgetIntro: ""
      },
      {
        id: "m07-l2",
        title: "Load capacitance and drive level",
        sections: [
          {
            h: "The capacitance the crystal expects",
            p: "A crystal is calibrated to hit its labelled frequency only when it sees a particular capacitance across its pins, its load capacitance CL, printed in the datasheet, commonly 6 to 12 pF. The two capacitors to ground appear to the crystal in series, so their combined value is C1 × C2 / (C1 + C2), half of either one if they are equal. On top of that comes stray capacitance from the chip pins, pads and traces, typically 2 to 5 pF. So CL = C1 × C2 / (C1 + C2) + Cstray. For equal capacitors, C = 2 × (CL − Cstray). Example: CL = 8 pF and an estimated 2 pF of stray gives C = 2 × 6 = 12 pF, exactly the value in this module's starter. Too much capacitance pulls the frequency low; too little pulls it high."
          },
          {
            h: "Drive level and start-up margin",
            p: "Drive level is the power the oscillator pumps into the crystal, usually tens to a couple of hundred microwatts. Each crystal has a maximum; exceed it and the crystal ages faster, shifts frequency or, in extreme cases, cracks. Larger load capacitors demand more current to swing, raising drive level and also weakening the loop. That is the other half of the balance: start-up margin, sometimes described as the ratio of the amplifier's available negative resistance to the crystal's resistance. Designers like a margin of at least three to five times, so that a cold, aged or slightly contaminated board still starts reliably. The chip's datasheet lists which crystals and load capacitances it supports; staying within that list keeps both drive level and margin in range."
          }
        ],
        keyIdeas: [
          "CL = C1 × C2 / (C1 + C2) + Cstray; for equal capacitors C = 2 × (CL − Cstray).",
          "CL = 8 pF with 2 pF stray gives 12 pF capacitors.",
          "Wrong load capacitance pulls the frequency by tens of ppm without stopping the oscillator.",
          "Too much drive ages or damages the crystal; too little margin causes unreliable start-up."
        ],
        widget: "crystal",
        widgetIntro: "Enter CL = 8 pF and stray = 2 pF and check you get 12 pF. Then raise the stray capacitance to 5 pF, as long traces would, and see how the correct capacitor value and the frequency error change."
      },
      {
        id: "m07-l3",
        title: "Laying out a crystal",
        sections: [
          {
            h: "Close, short and symmetric",
            p: "The crystal pins of a chip are a quiet, high-impedance part of the circuit: tiny currents, easily disturbed. Every millimetre of trace adds stray capacitance and acts as a small antenna for noise. So place the crystal as close to the chip's XC1 and XC2 pins as possible, a few millimetres at most, and keep the two traces short and as similar as you can, so the oscillator sees a balanced load. The two load capacitors go right beside the crystal, their signal pads on the crystal-to-chip traces. Their ground pads should join each other and drop to the ground plane through a via immediately, so that both capacitors share one short, clean ground rather than two meandering paths."
          },
          {
            h: "A guard of ground, and nothing underneath",
            p: "Surround the crystal area with ground: a ground pour on the top layer around the crystal and its capacitors, tied to the bottom plane with several vias, forms a guard that soaks up stray fields before they reach the sensitive traces. Underneath, keep a solid ground plane, but no other signals: a digital trace running beneath the crystal couples its edges straight into the oscillator, and a power trace there adds noise. Keep noisy neighbours away too: a DC-to-DC converter's inductor, the RF trace and antenna, and fast buses. And keep the crystal away from the board edge, mounting holes and connectors, where flexing stresses the board, since mechanical stress can shift a crystal's frequency."
          },
          {
            h: "Testing without breaking it",
            p: "When a crystal circuit misbehaves, the instinct is to probe it with an oscilloscope. Careful: a typical probe adds around 10 pF to whichever pin it touches, enough to shift the frequency or even stop the oscillator, so you end up measuring the probe instead of the circuit. Better clues come from outside the oscillator: many chips can output a divided-down clock on a spare pin, and a radio's frequency can be measured on a spectrum analyser or deduced from link quality. If you must probe, use the output pin of the amplifier and a low-capacitance probe. Good layout is the best test strategy: a crystal laid out by these rules almost always just works."
          }
        ],
        keyIdeas: [
          "Place the crystal within a few millimetres of the chip with short, symmetric traces.",
          "Load capacitors sit beside the crystal; their grounds join and drop to the plane through a nearby via.",
          "Guard with top-side ground and vias; keep solid ground below but no other-net traces under the crystal.",
          "Keep away from switching inductors, RF, fast buses and stressed areas; probing adds capacitance."
        ],
        widget: null,
        widgetIntro: ""
      }
    ],
    quiz: [
      {
        q: "A crystal specifies CL = 10 pF. You estimate 3 pF of stray capacitance. What equal load capacitors should you use?",
        options: ["10 pF each", "14 pF each", "20 pF each", "7 pF each"],
        answer: 1,
        explain: "C = 2 × (CL − Cstray) = 2 × (10 − 3) = 14 pF. Using 20 pF ignores the stray capacitance and the series combination; using CL directly forgets that the two capacitors appear in series, halving their effect."
      },
      {
        q: "A BLE board connects but with short range. The crystal capacitors are 22 pF instead of the recommended 12 pF. What is the likely effect?",
        options: [
          "None; bigger capacitors only make the clock more stable",
          "The board draws much less current",
          "The antenna impedance becomes 22 Ω",
          "The crystal is pulled off frequency, so the radio transmits slightly off channel and is heard weakly"
        ],
        answer: 3,
        explain: "Extra load capacitance pulls the frequency low by tens of ppm. The oscillator still runs, so everything seems fine, but the radio's carrier drifts toward the edge of the receiver's window, costing range."
      },
      {
        q: "Which of these is acceptable directly under a crystal?",
        options: [
          "An I²C clock trace on the bottom layer",
          "A 3.3 V power trace",
          "A solid ground plane with no other-net traces",
          "A switching regulator's inductor on the bottom side"
        ],
        answer: 2,
        explain: "Solid ground under the crystal is good: it shields and gives a stable reference. Signal or power traces under it couple their noise directly into the high-impedance oscillator nodes, and a switching inductor is one of the noisiest parts on a board."
      },
      {
        q: "Why should the crystal traces be short and roughly equal in length?",
        options: [
          "Short traces add less stray capacitance and pick up less noise, and symmetry gives the oscillator a balanced load",
          "Equal lengths make the crystal resonate at exactly twice the frequency",
          "Short traces carry more current, which the crystal needs",
          "It only matters for appearance"
        ],
        answer: 0,
        explain: "The crystal nodes carry tiny currents at high impedance. Every millimetre adds capacitance, shifting frequency, and acts as a little antenna. Balanced traces keep the two load capacitances similar, which is what the CL calculation assumes."
      },
      {
        q: "You probe XC1 with a standard 10 pF oscilloscope probe and the oscillator stops. What is the most likely explanation?",
        options: [
          "The crystal was already broken",
          "The probe added enough capacitance to weaken the oscillator loop below what it needs to keep running",
          "The probe shorted the chip's power supply",
          "Oscilloscopes cannot measure 32 MHz"
        ],
        answer: 1,
        explain: "A probe is not invisible. Adding about 10 pF to a node designed around 12 pF changes the load dramatically and can stall start-up. Use a clock-output pin or a low-capacitance probe instead."
      }
    ],
    project: {
      title: "Build it: a crystal that starts every time",
      brief: "The nRF52832 Bluetooth chip uses a 32 MHz crystal to set its radio frequency. With CL = 8 pF and about 2 pF of stray, the starter already has the right 12 pF load capacitors; your job is the layout. You will put the crystal right next to the XC1 and XC2 pins, tuck the capacitors against it, keep the two traces short and balanced, wrap the area in a ground guard and keep every other trace out from underneath. Do it right and the oscillator starts reliably and stays within the ppm budget the radio needs.",
      starter: "crystal",
      steps: [
        "Confirm the Board panel: 22 × 22 mm, 2 layers, 1.6 mm, 1 oz, JLCPCB standard preset.",
        "Place U1 near the centre and lock it. Tap the XC1 net to highlight U1's XC1 pin; XC2 sits right beside it.",
        "Drag Y1 so its XC1 pad is within 4 mm of U1's XC1 pin, rotated so its two pads line up with XC1 and XC2 and the traces will be short and parallel.",
        "Place C1 against the XC1 end of Y1 and C2 against the XC2 end, centres within 2 mm of Y1's centre, with their ground pads facing away from U1.",
        "Place C3 (100 nF) and C4 (4.7 µF) at a VDD pin on a different side of U1 from the crystal, and J1 (power pads) at the edge furthest from the crystal.",
        "Set width 0.2 mm and layer Top. Route XC1 from U1 to Y1 and C1, then XC2 from U1 to Y1 and C2. Make the two traces as short and as similar in shape as you can.",
        "Join the ground pads of C1 and C2 with a short trace and drop one or two vias right there.",
        "Route VDD at 0.4 mm from J1 to C4, C3 and U1, keeping it away from the crystal area. Route nothing under Y1 on either layer.",
        "Pour GND on the bottom layer, then pour GND on top so ground surrounds the crystal and its capacitors.",
        "Run Stitch vias, and add a few extra GND vias around the crystal guard if there are gaps.",
        "Run Check. Fix any crystal-too-far or trace-under-crystal items, and clear every error."
      ],
      goals: [
        { type: "near", a: "Y1", b: "U1", pin: "XC1", max: 4, label: "Crystal Y1 within 4 mm of U1's XC1 pin" },
        { type: "near", a: "C1", b: "Y1", max: 2, label: "C1 within 2 mm of the crystal" },
        { type: "near", a: "C2", b: "Y1", max: 2, label: "C2 within 2 mm of the crystal" },
        { type: "noCopperUnder", ref: "Y1", label: "No other-net traces under the crystal" },
        { type: "routed", label: "Every connection is routed" },
        { type: "drc", level: "error", label: "No DRC errors" }
      ],
      hints: [
        "The capacitor goals measure centre to centre. Lay each capacitor alongside a short end of the crystal, almost touching it, and check with Measure.",
        "If C1 and C2 cannot both fit within 2 mm, rotate them so they lie parallel to the crystal's ends instead of pointing away from it.",
        "noCopperUnder fails if any trace of another net crosses the crystal's outline on top or bottom. Tap the trace, delete it and reroute around the crystal.",
        "A ground pour under the crystal is fine; the goal only objects to other nets.",
        "If Y1 cannot get close enough to XC1, rotate U1 so its crystal pins face open board space, then rebuild the rest of the placement around it."
      ],
      reflection: "Your Y1 traces are a few millimetres long. Using a rough 0.1 pF per millimetre of trace, how much stray capacitance did you add, and would it change the right load capacitor value?"
    },
    reference: ["pcb-clocks-crystals", "crystal", "theory-resonance", "nrf52-ble-soc", "pcb-emi-emc", "pcb-design-review"]
  }
];
