// 1. Welcome button

let canManage = false;

function showMessage() {
    document.getElementById("message").innerText =
        "Welcome Krish! Let's explore CampusConnect.";
}


// 2. Variables

let announcements = [];

const container = document.getElementById("announcements");
const form = document.getElementById("announcementForm");
const searchInput = document.getElementById("searchInput");

const API_URL = "/api/announcements";


// 3. Common API request function

async function apiRequest(url, options = {}) {

    const response = await fetch(url, options);

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Request failed");
    }

    return data;
}


// 4. GET - Load announcements

async function loadAnnouncements() {

    try {

        announcements = await apiRequest(API_URL);

        displayAnnouncements();

    } catch (error) {

        alert(error.message);

    }
}


// 5. Display announcements

function displayAnnouncements() {

    container.innerHTML = "";

    const searchText = searchInput.value.trim().toLowerCase();

    announcements.forEach(function(item) {

        if (
            !item.title.toLowerCase().includes(searchText) &&
            !item.description.toLowerCase().includes(searchText)
        ) {
            return;
        }

        const card = document.createElement("div");
        card.className = "card";

        const title = document.createElement("h3");
        title.textContent = item.title;

        const description = document.createElement("p");
        description.textContent = item.description;

        const date = document.createElement("small");
        date.textContent = item.date;

        const editButton = document.createElement("button");
        editButton.textContent = "Edit";
        editButton.className = "edit-btn";

        editButton.onclick = function() {
            editAnnouncement(item);
        };

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";
        deleteButton.className = "delete-btn";

        deleteButton.onclick = function() {
            deleteAnnouncement(item.id);
        };

        
        card.append(title, description, date);

        if (canManage) {
           card.append(editButton, deleteButton);
}

        container.appendChild(card);

    });
}


// 6. POST - Add announcement

form.addEventListener("submit", async function(event) {

    event.preventDefault();

    const newAnnouncement = {

        title: document.getElementById("title").value.trim(),

        description: document
            .getElementById("description").value.trim(),

        date: document.getElementById("date").value
    };

    try {

        await apiRequest(API_URL, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify(newAnnouncement)

        });

        form.reset();

        await loadAnnouncements();

    } catch (error) {

        alert(error.message);

    }

});


// 7. PUT - Edit announcement

async function editAnnouncement(item) {

    const title = prompt("Edit title:", item.title);

    if (title === null) return;

    const description = prompt(
        "Edit description:",
        item.description
    );

    if (description === null) return;

    const date = prompt("Edit date (YYYY-MM-DD):", item.date);

    if (date === null) return;

    try {

        await apiRequest(`${API_URL}/${item.id}`, {

            method: "PUT",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                title,
                description,
                date
            })

        });

        await loadAnnouncements();

    } catch (error) {

        alert(error.message);

    }
}


// 8. DELETE - Remove announcement

async function deleteAnnouncement(id) {

    if (!confirm("Delete this announcement?")) return;

    try {

        await apiRequest(`${API_URL}/${id}`, {

            method: "DELETE"

        });

        await loadAnnouncements();

    } catch (error) {

        alert(error.message);

    }
}


// 9. Search functionality

searchInput.addEventListener("input", displayAnnouncements);


// 10. Load data when website opens

async function initializeDashboard() {

    canManage = false;

    try {

        const response = await fetch("/api/me");

        if (response.ok) {

            const user = await response.json();

            canManage = user.role === "admin";
        }

    } catch (error) {

        console.error("Account check failed:", error);

    }

    form.hidden = !canManage;

    document.getElementById("addNavLink").hidden =
        !canManage;

    await loadAnnouncements();
}

initializeDashboard();