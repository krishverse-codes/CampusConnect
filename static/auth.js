const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const message = document.getElementById("authMessage");
const authForms = document.getElementById("authForms");
const accountPanel = document.getElementById("accountPanel");


// Display status messages

function showStatus(text, success) {
    message.textContent = text;
    message.style.color = success ? "green" : "red";
}


// Send API request

async function authRequest(url, method, data) {
    const response = await fetch(url, {
        method: method,
        headers: {
            "Content-Type": "application/json"
        },
        body: data ? JSON.stringify(data) : undefined
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.error || "Request failed");
    }

    return result;
}


// Register student

registerForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const data = Object.fromEntries(
        new FormData(registerForm)
    );

    try {
        const result = await authRequest(
            "/api/register",
            "POST",
            data
        );

        showStatus(result.message + ". Please login.", true);

        loginForm.elements.email.value = data.email;

        registerForm.reset();

    } catch (error) {
        showStatus(error.message, false);
    }
});


// Login student

loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const data = Object.fromEntries(
        new FormData(loginForm)
    );

    try {
        const result = await authRequest(
            "/api/login",
            "POST",
            data
        );

        showStatus(result.message, true);

        loginForm.reset();

        await loadAccount();

    } catch (error) {
        showStatus(error.message, false);
    }
});


// Check current account

async function loadAccount() {
    try {
        const response = await fetch("/api/me");

        if (response.status === 401) {
            authForms.hidden = false;
            accountPanel.hidden = true;
            return;
        }

        if (!response.ok) {
            throw new Error("Unable to load account");
        }

        const user = await response.json();

        document.getElementById("studentName").textContent =
            "Welcome, " + user.name;

        document.getElementById("studentEmail").textContent =
            user.email;

        authForms.hidden = true;
        accountPanel.hidden = false;

    } catch (error) {
        showStatus(error.message, false);
    }
}


// Logout student

document.getElementById("logoutButton")
    .addEventListener("click", async function() {

        try {
            await authRequest("/api/logout", "POST");

            showStatus("Logout successful", true);

            await loadAccount();

        } catch (error) {
            showStatus(error.message, false);
        }
    });


// Check account when page opens

loadAccount();