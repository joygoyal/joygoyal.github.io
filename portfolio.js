const projectOpeners = new WeakMap();

for (const button of document.querySelectorAll("[data-dialog]")) {
  const dialog = document.getElementById(button.dataset.dialog);

  button.addEventListener("click", () => {
    projectOpeners.set(dialog, button);
    dialog.showModal();
  });
}

for (const dialog of document.querySelectorAll(".project-dialog")) {
  dialog.addEventListener("close", () => projectOpeners.get(dialog)?.focus({ preventScroll: true }));
}

const snippets = {
  loops: {
    code: "int total = 0;\nfor (int i = 1; i <= 3; i++) {\n    total += i;\n}\nSystem.out.println(total);",
    output: "6 — the loop adds 1, 2, and 3 to total."
  },
  conditionals: {
    code: 'int score = 72;\nif (score >= 75) {\n    System.out.println("Distinction");\n} else if (score >= 50) {\n    System.out.println("Pass");\n} else {\n    System.out.println("Try again");\n}',
    output: "Pass — 72 meets the second condition, score >= 50."
  }
};

const javaTopic = document.getElementById("java-topic");
const javaCode = document.getElementById("java-code");
const javaReveal = document.getElementById("java-reveal");
const javaResult = document.getElementById("java-result");

function displaySnippet() {
  javaCode.textContent = snippets[javaTopic.value].code;
  javaResult.hidden = true;
  javaResult.textContent = "";
  javaReveal.setAttribute("aria-expanded", "false");
  javaReveal.textContent = "Reveal output";
}

javaTopic.addEventListener("change", displaySnippet);
javaReveal.addEventListener("click", () => {
  if (!javaResult.hidden) {
    displaySnippet();
    return;
  }

  javaResult.hidden = false;
  javaResult.textContent = snippets[javaTopic.value].output;
  javaReveal.setAttribute("aria-expanded", "true");
  javaReveal.textContent = "Hide output";
});
displaySnippet();

const purchase = document.getElementById("purchase");
const pulseBalance = document.getElementById("pulse-balance");
const formatRupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0
});

function updateBalance() {
  const startingBalance = 12000;
  const upcomingBills = 4000;
  pulseBalance.value = formatRupees.format(startingBalance - upcomingBills - Number(purchase.value));
}

purchase.addEventListener("change", updateBalance);
updateBalance();

const emailLink = document.getElementById("email-link");
const copyButton = document.getElementById("copy-email");
const copyFeedback = document.getElementById("copy-feedback");

copyButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(emailLink.textContent.trim());
    copyFeedback.textContent = "Email address copied.";
  } catch {
    copyFeedback.textContent = "Copy is unavailable. Use the email link to open your mail app.";
  }
});
