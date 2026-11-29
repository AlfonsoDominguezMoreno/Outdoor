document.addEventListener("DOMContentLoaded", () => {
  if (getToken()) {
    window.location.replace("home.html");
    return;
  }

  const form = document.getElementById("register-form");
  const feedback = document.getElementById("register-feedback");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    feedback.textContent = "Registrando guía...";
    feedback.className = "feedback info";

    const payload = {
      name: document.getElementById("fullname").value.trim(),
      itsonId: document.getElementById("itsonId").value.trim(),
      email: document.getElementById("reg-email").value.trim(),
      password: document.getElementById("reg-password").value,
    };

    try {
      await apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      feedback.textContent = "Cuenta creada con éxito. Redirigiendo al login...";
      feedback.className = "feedback success";
      setTimeout(() => {
        window.location.href = "index.html";
      }, 1200);
    } catch (err) {
      feedback.textContent = err.message;
      feedback.className = "feedback error";
    }
  });
});