document.addEventListener("DOMContentLoaded", () => {
  if (getToken()) {
    window.location.replace("home.html");
    return;
  }

  const form = document.getElementById("login-form");
  const feedback = document.getElementById("login-feedback");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    feedback.textContent = "Verificando credenciales...";
    feedback.className = "feedback info";

    const payload = {
      email: document.getElementById("email").value.trim(),
      password: document.getElementById("password").value,
    };

    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (!data.token) {
        throw new Error("La API no devolvió un token válido.");
      }

      saveSession(data.token, data.user);
      window.location.replace("home.html");
    } catch (err) {
      feedback.textContent = err.message;
      feedback.className = "feedback error";
    }
  });
});