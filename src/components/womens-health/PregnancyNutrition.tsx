import { useState } from "react";
import { Link } from "react-router-dom";
import { Apple, Ban, Droplet, Stethoscope, Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Stage = {
  id: 1 | 2 | 3;
  label: string;
  weeks: string;
  focus: string;
  groups: { title: string; why: string; foods: string[] }[];
  tips: string[];
};

const STAGES: Stage[] = [
  {
    id: 1,
    label: "First trimester",
    weeks: "Weeks 1 to 12",
    focus: "Your baby's brain, spine and organs are forming. Quality matters more than quantity. You don't need extra calories yet.",
    groups: [
      { title: "Folate-rich foods", why: "Helps the baby's brain and spine form properly.", foods: ["Ugu and spinach", "Beans and lentils", "Oranges", "Avocado", "Fortified cereals", "Okra"] },
      { title: "Gentle foods for nausea", why: "Vitamin B6 and plain starchy foods ease morning sickness.", foods: ["Bananas", "Ginger tea", "Dry crackers or toast", "Plain rice", "Boiled potatoes", "Pap (ogi)"] },
      { title: "Protein", why: "Builds the baby's first tissues and the placenta.", foods: ["Well-cooked eggs", "Chicken", "Beans", "Groundnuts", "Yoghurt", "Fresh fish, well cooked"] },
    ],
    tips: ["Eat small meals every 2 to 3 hours instead of three large ones.", "Take the folic acid your doctor or midwife recommends every day.", "Sip water between meals if drinking with food makes you feel sick."],
  },
  {
    id: 2,
    label: "Second trimester",
    weeks: "Weeks 13 to 26",
    focus: "Your baby is growing fast and building bones and blood. You need roughly one extra small meal a day.",
    groups: [
      { title: "Iron-rich foods", why: "Makes the extra blood that carries oxygen to your baby and helps prevent anaemia.", foods: ["Lean beef or goat meat", "Beans", "Ugu and green leafy vegetables", "Eggs", "Dried fish", "Millet and sorghum"] },
      { title: "Vitamin C with your meals", why: "Helps your body take in iron from food.", foods: ["Oranges", "Pawpaw", "Tomatoes", "Bell peppers", "Guava", "Pineapple"] },
      { title: "Calcium and vitamin D", why: "Builds strong bones and teeth.", foods: ["Milk", "Yoghurt", "Sardines with soft bones", "Soya milk", "Okra", "Eggs"] },
      { title: "Healthy fats (omega-3)", why: "Supports the baby's brain and eyes.", foods: ["Sardines", "Titus (mackerel), well cooked", "Walnuts", "Groundnuts", "Avocado"] },
    ],
    tips: ["Avoid tea or coffee with meals because they reduce the iron you take in.", "Keep taking your iron and folic acid tablets as prescribed.", "Choose fruit, nuts or yoghurt for snacks instead of sugary drinks."],
  },
  {
    id: 3,
    label: "Third trimester",
    weeks: "Weeks 27 to 40",
    focus: "Your baby is gaining weight and storing energy for birth. Eat a little more, in smaller portions.",
    groups: [
      { title: "Steady energy", why: "Whole, slow-release foods keep you going and steady your blood sugar.", foods: ["Oats", "Sweet potatoes", "Brown rice or ofada rice", "Unripe plantain", "Whole-wheat bread", "Yam in small portions"] },
      { title: "Fibre", why: "Eases constipation, which is common late in pregnancy.", foods: ["Beans", "Vegetable soups (efo, okra)", "Pawpaw", "Apples", "Carrots", "Garden egg"] },
      { title: "Protein and calcium", why: "Your baby's weight and bones grow fastest now.", foods: ["Fish, well cooked", "Chicken", "Eggs", "Milk and yoghurt", "Moin moin", "Groundnuts"] },
    ],
    tips: ["Eat 5 to 6 small meals and avoid lying down straight after eating to reduce heartburn.", "Go easy on salt, fried foods and very spicy meals.", "Cook with iodised salt and keep drinking water through the day."],
  },
];

const AVOID = [
  "Alcohol of any kind",
  "Raw or undercooked meat, fish and eggs (including suya that is not cooked through)",
  "Unpasteurised milk, and soft cheese made from it",
  "Large fish high in mercury, such as shark, swordfish and king mackerel",
  "Liver in large amounts (too much vitamin A)",
  "More than 2 cups of coffee or strong tea a day, and energy drinks",
  "Herbal mixtures (agbo) or supplements your doctor has not approved",
  "Eating clay or chalk (nzu), which can contain lead",
  "Unwashed fruit and vegetables",
];

interface Props {
  /** The stage the woman is in now, when her dates are known. */
  currentTrimester?: 1 | 2 | 3;
  week?: number;
}

export default function PregnancyNutrition({ currentTrimester, week }: Props) {
  const [active, setActive] = useState<1 | 2 | 3>(currentTrimester ?? 1);
  const stage = STAGES.find((s) => s.id === active)!;

  return (
    <div className="space-y-4">
      <Card className="p-4 border-0 bg-wh-pink-soft">
        <p className="text-sm flex items-start gap-2">
          <Apple className="h-4 w-4 text-wh-pink mt-0.5 shrink-0" />
          <span>
            <span className="font-semibold">Eating well for you and your baby.</span>{" "}
            {currentTrimester
              ? `You are in week ${week}. The ${STAGES[currentTrimester - 1].label.toLowerCase()} guide is open for you.`
              : "Pick your stage of pregnancy to see what to eat."}
          </span>
        </p>
      </Card>

      <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Stage of pregnancy">
        {STAGES.map((s) => (
          <button
            key={s.id}
            role="tab"
            aria-selected={active === s.id}
            onClick={() => setActive(s.id)}
            className={`rounded-2xl border px-2 py-2.5 text-center transition-colors ${
              active === s.id ? "border-wh-pink bg-wh-pink text-white" : "border-border bg-card text-foreground"
            }`}
          >
            <span className="block text-[13px] font-semibold leading-tight">{s.label}</span>
            <span className={`block text-[11px] mt-0.5 ${active === s.id ? "text-white/85" : "text-muted-foreground"}`}>{s.weeks}</span>
            {currentTrimester === s.id && <span className="block text-[10px] font-semibold mt-0.5">You are here</span>}
          </button>
        ))}
      </div>

      <p className="text-sm text-muted-foreground">{stage.focus}</p>

      <div className="space-y-3">
        {stage.groups.map((g) => (
          <Card key={g.title} className="p-4">
            <p className="font-semibold text-sm">{g.title}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{g.why}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {g.foods.map((f) => (
                <Badge key={f} variant="secondary" className="font-normal bg-wh-green-soft text-foreground">{f}</Badge>
              ))}
            </div>
          </Card>
        ))}
      </div>

      <Card className="p-4">
        <p className="font-semibold text-sm">Helpful habits at this stage</p>
        <ul className="mt-2 space-y-2">
          {stage.tips.map((t) => (
            <li key={t} className="flex items-start gap-2 text-sm">
              <Check className="h-4 w-4 text-wh-green mt-0.5 shrink-0" /> <span>{t}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="p-4 border-0 bg-wh-blue-soft">
        <p className="text-sm flex items-start gap-2">
          <Droplet className="h-4 w-4 text-wh-blue mt-0.5 shrink-0" />
          <span><span className="font-semibold">Water:</span> aim for 8 to 10 glasses a day at every stage, more in hot weather.</span>
        </p>
      </Card>

      <Card className="p-4 border-destructive/30">
        <p className="font-semibold text-sm flex items-center gap-2"><Ban className="h-4 w-4 text-destructive" /> Avoid throughout pregnancy</p>
        <ul className="mt-2 space-y-1.5 list-disc pl-5 text-sm text-foreground/85">
          {AVOID.map((a) => <li key={a}>{a}</li>)}
        </ul>
      </Card>

      <Card className="p-4">
        <p className="text-xs text-muted-foreground">
          This is general guidance. If you have diabetes, high blood pressure, anaemia, allergies or severe vomiting, your needs are different. Ask a doctor for a plan that fits you.
        </p>
        <Button asChild className="mt-3 w-full bg-wh-pink hover:bg-wh-pink-deep text-white">
          <Link to="/book-appointment"><Stethoscope className="mr-2 h-4 w-4" /> Talk to a doctor</Link>
        </Button>
      </Card>
    </div>
  );
}
