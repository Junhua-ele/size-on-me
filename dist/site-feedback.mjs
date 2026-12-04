const form = document.getElementById("site-feedback");
if (form) {
  const status = document.getElementById("feedback-status");
  const button = form.querySelector("button[type=submit]");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = "Sending your message…";
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (!response.ok) throw new Error("Feedback failed");
      form.reset();
      status.textContent = "Thanks. Your message was received.";
    } catch {
      status.textContent = "The message could not be sent. Please try again.";
    } finally {
      button.disabled = false;
    }
  });
}
