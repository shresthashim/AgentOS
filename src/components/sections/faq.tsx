import { Mail, Plus } from "lucide-react";
import { CONTACT_EMAIL } from "@/lib/site";

const QUESTIONS = [
  {
    q: "Do I need to know how to code?",
    a: "No. Pick a starting point and add steps from a list, or begin from a template.",
  },
  {
    q: "Which apps can I connect?",
    a: "Gmail, Google Sheets, Google Calendar, Slack, Notion, GitHub and Todoist, plus built-in steps for spreadsheets, templates and AI writing.",
  },
  {
    q: "When does a workflow need approval?",
    a: "Any step that sends a message or changes a connected app waits for a workspace Owner. Reading and calculating run on their own.",
  },
  {
    q: "What does the AI see?",
    a: "Only what a step gives it. Run AI on your own computer, or use Google Gemini. Steps that only calculate never use AI.",
  },
  {
    q: "What happens if a step fails?",
    a: "The run stops there and the history shows why. Fix it and retry from that step; finished steps are not repeated.",
  },
  {
    q: "Can my whole team use it?",
    a: "Yes. Owners manage access and approvals, Editors build and run, Viewers look.",
  },
];

/**
 * Questions as a stack of cards, one open at a time. The heading and a way to
 * ask something else stay in view beside them on wide screens.
 */
export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="border-t border-line bg-surface py-24 sm:py-32">
      <div className="wrap grid gap-12 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="faq-title" className="reveal-3d heading text-[length:clamp(2rem,1.3rem+2.4vw,3.1rem)]">
            Questions, answered
          </h2>
          <div className="lit-edge mt-8 rounded-[1.5rem] border border-line bg-canvas p-6">
            <span className="flex size-10 items-center justify-center rounded-xl bg-cobalt-tint text-cobalt-ink">
              <Mail size={18} aria-hidden="true" />
            </span>
            <p className="mt-4 font-semibold">Still have a question?</p>
            <a href={`mailto:${CONTACT_EMAIL}`} className="btn btn-secondary mt-5 h-11 px-4 text-[15px]">
              Email us
            </a>
          </div>
        </div>

        <ol className="faq-list space-y-3">
          {QUESTIONS.map((item, i) => (
            <li key={item.q} className="reveal-3d">
              <details
                name="faq"
                open={i === 0}
                className="group rounded-2xl border border-line bg-canvas transition-[border-color,background-color,box-shadow] duration-300 hover:border-line-strong open:border-[color-mix(in_srgb,var(--cobalt)_45%,var(--line))] open:bg-[color-mix(in_srgb,var(--cobalt)_5%,var(--canvas))] open:shadow-[inset_0_1px_0_rgb(255_255_255/0.05),0_24px_48px_-32px_rgb(var(--shadow)/0.7)]"
              >
                <summary className="flex cursor-pointer list-none items-center gap-5 rounded-2xl px-5 py-5 text-[17px] font-semibold sm:px-6 sm:text-lg [&::-webkit-details-marker]:hidden">
                  <span aria-hidden="true" className="label-mono w-6 shrink-0 text-ink-faint transition-colors group-open:text-cobalt-ink">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="flex-1">{item.q}</span>
                  <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line-strong text-ink-muted transition-[transform,background-color,border-color,color] duration-300 group-hover:text-ink group-open:rotate-45 group-open:border-cobalt group-open:bg-cobalt group-open:text-white"
                  >
                    <Plus size={16} />
                  </span>
                </summary>
                <p className="max-w-[62ch] pb-6 pl-[4rem] pr-5 text-ink-muted sm:pl-[4.25rem] sm:pr-16">{item.a}</p>
              </details>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
