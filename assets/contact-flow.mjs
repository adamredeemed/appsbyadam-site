export const choices = {
  reason: [
    ["sales", "✦", "Thinking about an app"],
    ["support", "⚙", "Something's not working"],
    ["billing", "▤", "Billing or cancel"],
    ["other", "✎", "Something else"],
  ],
  goal: [
    ["fit", "◎", "See if it fits what I need"],
    ["start", "↗", "Find out how to get started"],
    ["price", "▤", "Ask about pricing"],
    ["other", "✎", "Something else"],
  ],
  issue: [
    ["signin", "⚿", "I can’t sign in"],
    ["feature", "⚙", "A feature isn’t working"],
    ["setup", "↗", "I’m stuck setting it up"],
    ["other", "✎", "Something else"],
  ],
};

export const paths = {
  sales: ["reason", "app", "goal", "email"],
  support: ["reason", "app", "issue", "help", "email"],
  billing: ["reason", "help", "email"],
  other: ["reason", "email"],
};

export function helpFor(reason, app, issue) {
  if (reason === "billing") return {
    title: "Need to manage or cancel a plan?",
    copy: "Open the app you subscribed to and go to Settings → Billing to cancel. For the Apps by Adam Club, use Settings → Billing in Skool. You can follow those steps right away.",
    links: [["Open Skool for my Club membership", "https://www.skool.com/apps-by-adam-7858"], ["See billing and cancellation terms", "/terms/"]],
  };
  const copy = {
    signin: "Open the app’s sign-in page and look for its password reset option. If you joined with Google, try that same sign-in method again.",
    feature: "Check the app page to see what’s available. If a feature you already use is stuck, try reloading the page once.",
    setup: "Start with the app page for an overview and any available setup steps.",
    other: "The app page is a good place to check what’s available and how to get started.",
  };
  return {
    title: "Does this help?",
    copy: copy[issue],
    links: [app ? [`Open the ${app.name} page`, app.href] : ["Find my app", "/#apps"]],
  };
}
