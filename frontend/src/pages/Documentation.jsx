import { AppShell } from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const sections = [
  {
    title: "1. Managing Food Inventory",
    body: "Open Food Items from the sidebar to add groceries with categories and units, edit existing entries, mark items as used, scan food items with your camera using YOLOv5, or upload an expiry-date photo for OCR extraction.",
  },
  {
    title: "2. Expiry Alerts & Scheduling",
    body: "Items expiring within 7 days are highlighted as Expiring Soon and past-due items as Expired. Enable Email Alerts on the Food Items page and configure your daily schedule.",
  },
  {
    title: "3. Recipe Generator",
    body: "Visit Recipe Generator to select ingredients (or one-click select expiring items), view matching Spoonacular recipes, and bookmark favorites for later.",
  },
  {
    title: "4. NGO Donations & Crowdfunding",
    body: "Submit surplus food donation requests to verified NGOs and track live status updates (Pending, Accepted, Picked Up). Launch or back local sustainability campaigns on the Crowdfunding page.",
  },
];

function Documentation() {
  return (
    <AppShell title="Documentation">
      <div className="container mx-auto max-w-4xl space-y-6">
        <h1 className="text-3xl font-bold">GreenBite Guide</h1>
        {sections.map((section) => (
          <Card key={section.title}>
            <CardHeader>
              <CardTitle>{section.title}</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">{section.body}</CardContent>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}

export default Documentation;
