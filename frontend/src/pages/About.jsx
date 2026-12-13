import { useMemo } from "react";
import { AppShell } from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function About() {
  const cards = useMemo(
    () => [
      {
        title: "Reduce Food Waste with GreenBite",
        content:
          "GreenBite is a smart digital food waste management platform that helps households and communities track inventory, catch expiring items early, discover leftover recipes, and donate surplus food to approved NGOs.",
      },
      {
        title: "Core Platform Capabilities",
        content: (
          <ul className="text-muted-foreground space-y-2 list-disc pl-5">
            <li>
              <strong>Smart Food Tracking:</strong> Categorize items, quantities, and expiry dates in real time.
            </li>
            <li>
              <strong>AI Detection & OCR:</strong> Identify groceries via YOLOv5 camera capture and extract expiry dates using Tesseract OCR.
            </li>
            <li>
              <strong>Scheduled Email Alerts:</strong> Get notified ahead of expiry so food gets used or donated on time.
            </li>
            <li>
              <strong>Recipe Discovery:</strong> Generate recipes prioritizing ingredients that expire soon.
            </li>
            <li>
              <strong>Verified NGO Coordination:</strong> Route surplus food donations through admin-approved NGOs.
            </li>
          </ul>
        ),
      },
      {
        title: "How It Works",
        content: (
          <ol className="text-muted-foreground space-y-2 list-decimal pl-5">
            <li>Add groceries manually, with camera AI detection, or via expiry-label OCR.</li>
            <li>Monitor freshness analytics and priority alerts from the Dashboard.</li>
            <li>Use expiring ingredients in the Recipe Generator or mark items as Used to earn XP.</li>
            <li>Donate surplus items to verified NGOs and support local sustainability campaigns.</li>
          </ol>
        ),
      },
    ],
    []
  );

  return (
    <AppShell title="About">
      <div className="container mx-auto max-w-4xl space-y-6">
        {cards.map((card, index) => (
          <Card key={card.title}>
            <CardHeader>
              <CardTitle className={index === 0 ? "text-2xl sm:text-3xl font-bold" : "text-xl font-semibold"}>
                {card.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">{card.content}</CardContent>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}

export default About;
