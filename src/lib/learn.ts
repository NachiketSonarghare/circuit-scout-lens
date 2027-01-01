export type LearningLevel = "Beginner" | "Intermediate (B.Tech EEE/ECE)" | "Advanced";

export interface LearningModule {
  id: string;
  title: string;
  level: LearningLevel;
  topic: string;
  duration: string;
  summary: string;
  keyPoints: string[];
  pinoutTip: string;
  experiment: {
    title: string;
    parts: string[];
    steps: string[];
  };
  diagramKind: "voltage-divider" | "relay-driver" | "rc-filter" | "mosfet-pwm";
}

export interface QuizQuestion {
  id: string;
  level: LearningLevel;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const LEARNING_MODULES: LearningModule[] = [
  {
    id: "mod-voltage-divider",
    title: "Resistors, Ohm's Law & Voltage Dividers",
    level: "Beginner",
    topic: "Passive Networks",
    duration: "10 min",
    summary:
      "Learn how resistors limit current and divide voltages safely for sensors, LEDs, and microcontroller ADC inputs.",
    keyPoints: [
      "Ohm's Law: V = I × R. Power dissipated in a resistor is P = V × I = I² × R.",
      "Two resistors in series divide the input voltage: Vout = Vin × R2 / (R1 + R2).",
      "Always check resistor wattage (1/4 W = 250 mW) so the component does not overheat.",
    ],
    pinoutTip:
      "Resistors are non-polarised. For 4-band colour codes, read from the band closest to the end toward the gold/silver tolerance band.",
    experiment: {
      title: "Step down 5 V to 3.3 V for a sensor input",
      parts: ["1 kΩ resistor (R1)", "2 kΩ (or 2.2 kΩ) resistor (R2)", "5 V DC supply", "Multimeter"],
      steps: [
        "Connect R1 between +5 V and the output node.",
        "Connect R2 between the output node and GND.",
        "Measure Vout with a multimeter — expect ~3.33 V with 1 kΩ / 2 kΩ.",
      ],
    },
    diagramKind: "voltage-divider",
  },
  {
    id: "mod-relay-driver",
    title: "Driving Relays Safely with Transistors & Flyback Diodes",
    level: "Intermediate (B.Tech EEE/ECE)",
    topic: "Switching & Protection",
    duration: "15 min",
    summary:
      "Understand why microcontrollers cannot drive relay coils directly and how an NPN BJT + 1N4007 flyback diode protect the logic stage.",
    keyPoints: [
      "A 5 V relay coil draws ~70 mA, exceeding a typical 20–40 mA MCU GPIO limit.",
      "An NPN transistor (e.g. BC547 or 2N2222) acts as a low-side switch controlled through a 1 kΩ–4.7 kΩ base resistor.",
      "When the coil turns off, inductive kickback (-L·di/dt) creates a high-voltage spike; the anti-parallel flyback diode safely circulates that current.",
    ],
    pinoutTip:
      "1N4007 cathode (silver band) MUST connect to +5 V and anode to the transistor collector — never the other way around.",
    experiment: {
      title: "Build a 5 V low-side relay driver on a breadboard",
      parts: ["5 V SPDT Relay", "BC547 or 2N2222 NPN", "1N4007 diode", "1 kΩ resistor", "5 V supply"],
      steps: [
        "Place the 1N4007 directly across the relay coil pins (band toward +5 V).",
        "Connect collector to the other coil pin, emitter to GND.",
        "Drive the base through a 1 kΩ resistor from +5 V or an MCU GPIO to hear the relay click.",
      ],
    },
    diagramKind: "relay-driver",
  },
  {
    id: "mod-rc-filter",
    title: "RC Time Constants, Decoupling & Low-Pass Filtering",
    level: "Intermediate (B.Tech EEE/ECE)",
    topic: "Analog & Signal Integrity",
    duration: "15 min",
    summary:
      "Master τ = R × C, cutoff frequency fc = 1 / (2πRC), and why every IC needs a 100 nF ceramic decoupling capacitor.",
    keyPoints: [
      "One time constant τ = R × C charges a capacitor to 63.2% of the step voltage.",
      "A series R and shunt C form a first-order low-pass filter with -3 dB cutoff fc = 1 / (2πRC).",
      "100 nF ceramic capacitors placed right next to IC VCC/GND pins supply fast switching current spikes.",
    ],
    pinoutTip:
      "Ceramic capacitors (100 nF, marked '104') are non-polarised; electrolytic capacitors have a negative stripe and shorter lead.",
    experiment: {
      title: "Smooth a PWM signal into an analog DC voltage",
      parts: ["10 kΩ resistor", "1 µF capacitor", "5 V PWM source (e.g. Arduino)", "Multimeter"],
      steps: [
        "Connect the 10 kΩ resistor from the PWM pin to the output node.",
        "Connect the 1 µF capacitor from the output node to GND (fc ≈ 15.9 Hz).",
        "Set PWM duty cycle to 50% and measure ~2.5 V steady DC at the output.",
      ],
    },
    diagramKind: "rc-filter",
  },
  {
    id: "mod-mosfet-pwm",
    title: "Power MOSFET Switching, Gate Drive & Thermal Derating",
    level: "Advanced",
    topic: "Power Electronics",
    duration: "20 min",
    summary:
      "Design reliable high-current DC motor and heater switches using RDS(on), gate-charge losses, and flyback protection.",
    keyPoints: [
      "Conduction loss is Pcond = I² × RDS(on); always verify RDS(on) at your actual gate voltage VGS.",
      "A 100 Ω series gate resistor damps ringing, while a 10 kΩ gate-to-source pull-down prevents floating turn-on during MCU reset.",
      "For inductive loads (motors/solenoids), add a fast Schottky freewheeling diode across the load.",
    ],
    pinoutTip:
      "Standard TO-220 MOSFETs (IRFZ44N, IRL540N) follow Gate-Drain-Source (G-D-S) left to right with the metal tab connected to Drain.",
    experiment: {
      title: "Verify gate-threshold vs full saturation on a 12 V load",
      parts: ["Logic-level MOSFET (IRL540N)", "100 Ω & 10 kΩ resistors", "12 V lamp/motor", "1N5822 Schottky"],
      steps: [
        "Wire Drain to the negative side of the 12 V load, Source to GND.",
        "Add 10 kΩ from Gate to Source and 100 Ω from the 5 V control signal to Gate.",
        "Measure VDS when ON: a fully enhanced MOSFET should drop less than 0.2 V at a few amps.",
      ],
    },
    diagramKind: "mosfet-pwm",
  },
];

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: "q1",
    level: "Beginner",
    question: "Why must you put a series resistor in line with a standard 5 mm indicator LED on a 5 V supply?",
    options: [
      "To convert AC to DC",
      "To limit current so the LED does not burn out",
      "To reverse the LED polarity",
      "To increase the supply voltage",
    ],
    correctIndex: 1,
    explanation:
      "An LED has a steep exponential I-V curve above its forward voltage (~2 V). Without a series resistor, excessive current flows and destroys the junction.",
  },
  {
    id: "q2",
    level: "Intermediate (B.Tech EEE/ECE)",
    question: "What is the primary purpose of a flyback diode connected across a relay coil?",
    options: [
      "To double the coil voltage",
      "To speed up the relay contacts",
      "To clamp the high-voltage inductive spike when the coil turns off",
      "To reduce AC mains ripple",
    ],
    correctIndex: 2,
    explanation:
      "When coil current is interrupted abruptly, V = -L(di/dt) generates a large reverse voltage spike that can destroy the driver transistor. The diode provides a safe decay path.",
  },
  {
    id: "q3",
    level: "Intermediate (B.Tech EEE/ECE)",
    question: "What is the -3 dB cutoff frequency of an RC low-pass filter with R = 10 kΩ and C = 100 nF?",
    options: ["~15.9 Hz", "~159 Hz", "~1.59 kHz", "~15.9 kHz"],
    correctIndex: 1,
    explanation: "fc = 1 / (2π × 10,000 × 100×10⁻⁹) = 1 / (2π × 0.001) ≈ 159.15 Hz.",
  },
  {
    id: "q4",
    level: "Advanced",
    question: "Why is a 10 kΩ pull-down resistor commonly placed between Gate and Source of an N-channel MOSFET?",
    options: [
      "To keep the MOSFET safely OFF when the microcontroller pin is floating at boot",
      "To increase switching speed",
      "To drop VDS to zero",
      "To replace the flyback diode",
    ],
    correctIndex: 0,
    explanation:
      "A MOSFET gate has very high input impedance. During power-up or reset, an MCU GPIO is high-impedance, so stray charge could turn the MOSFET partially ON without a pull-down.",
  },
  {
    id: "q5",
    level: "Beginner",
    question: "Which pin of a TO-220 7805 linear voltage regulator is connected to its metal mounting tab?",
    options: ["Input (VIN)", "Ground (GND)", "Output (+5 V)", "None — the tab is isolated"],
    correctIndex: 1,
    explanation:
      "On a standard 7805 (TO-220), pin 2 (centre) and the metal tab are both Ground (GND). Note that some negative regulators like 7905 have VIN on the tab!",
  },
];
