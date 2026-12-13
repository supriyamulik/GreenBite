import { useEffect, useMemo, useState } from "react";
import { onValue, push, ref, set } from "firebase/database";
import { Search } from "lucide-react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { AppShell } from "@/components/AppShell";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { database } from "@/firebaseConfig";
import { useAuth } from "@/UserContext";

const faqs = [
  {
    question: "How do I add or scan a food item?",
    answer:
      'Open Food Items from the sidebar. Add an item manually with its category and expiry date, upload an expiry label photo for OCR extraction, or use the camera scanner for AI detection.',
  },
  {
    question: "How do I mark an item as consumed?",
    answer:
      'Click the "Used" button on any row in the Food Items table. Consuming items before expiry counts toward your Items Saved and Achievements XP.',
  },
  {
    question: "How can I enable or disable expiry alerts?",
    answer:
      "Toggle Email Alerts at the top of the Food Items page and set your preferred daily time, or toggle the bell icon on individual food items.",
  },
  {
    question: "Can I edit a food item after adding it?",
    answer:
      'Yes. Click "Edit" on any item in the Food Items table, update its details in the form, and click "Update Item".',
  },
  {
    question: "What do the expiry status badges mean?",
    answer:
      '"Fresh" means more than 7 days remain. "Expiring Soon" means 0–7 days remain. "Expired" indicates the expiry date has passed.',
  },
];

export default function Help() {
  const { user } = useAuth();
  const userId = user?.uid || null;

  const [complaint, setComplaint] = useState({ subject: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [tickets, setTickets] = useState([]);
  const [faqQuery, setFaqQuery] = useState("");

  useEffect(() => {
    if (!userId) {
      setTickets([]);
      return;
    }

    const unsubscribe = onValue(ref(database, "feedback"), (snapshot) => {
      const mine = [];
      snapshot.forEach((childSnapshot) => {
        const val = childSnapshot.val();
        if (val?.userId === userId) {
          mine.push({ id: childSnapshot.key, ...val });
        }
      });
      mine.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      setTickets(mine);
    });

    return () => unsubscribe();
  }, [userId]);

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return faqs;
    return faqs.filter(
      (f) => f.question.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q)
    );
  }, [faqQuery]);

  const handleComplaintSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const feedbackRef = push(ref(database, "feedback"));
      await set(feedbackRef, {
        userId: userId || "anonymous",
        email: user?.email || "",
        subject: complaint.subject.trim(),
        message: complaint.message.trim(),
        status: "Open",
        createdAt: new Date().toISOString(),
      });
      toast.success("Your support ticket has been submitted.");
      setComplaint({ subject: "", message: "" });
    } catch (error) {
      toast.error("Failed to submit ticket: " + error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell title="Help & Support">
      <div className="container mx-auto max-w-4xl space-y-8">
        <Card>
          <CardHeader>
            <CardTitle>Submit Support Request or Feedback</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleComplaintSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="subject">Subject</Label>
                <Input
                  id="subject"
                  value={complaint.subject}
                  onChange={(e) => setComplaint({ ...complaint, subject: e.target.value })}
                  placeholder="Brief summary of your question or issue"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="message">Message</Label>
                <Textarea
                  id="message"
                  value={complaint.message}
                  onChange={(e) => setComplaint({ ...complaint, message: e.target.value })}
                  placeholder="Provide details so we can help quickly"
                  required
                  rows={4}
                />
              </div>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Submitting..." : "Submit Ticket"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your Support Tickets ({tickets.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {tickets.length > 0 ? (
              <div className="space-y-3">
                {tickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border p-3"
                  >
                    <div>
                      <p className="font-medium">{ticket.subject}</p>
                      <p className="text-sm text-muted-foreground">{ticket.message}</p>
                    </div>
                    <Badge variant={ticket.status === "Resolved" ? "secondary" : "default"}>
                      {ticket.status || "Open"}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">
                You have not submitted any support tickets yet.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <CardTitle>Frequently Asked Questions</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search FAQs..."
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                className="pl-8"
              />
            </div>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              {filteredFaqs.map((faq, index) => (
                <AccordionItem value={`item-${index}`} key={faq.question}>
                  <AccordionTrigger>{faq.question}</AccordionTrigger>
                  <AccordionContent>{faq.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      </div>
      <ToastContainer position="top-right" />
    </AppShell>
  );
}
