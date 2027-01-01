// =====================================
// 1. GET STARTED BUTTON
// =====================================

function showMessage() {
    document.getElementById("message").innerText =
        "Welcome Krish! Let's explore CampusConnect.";
}


// =====================================
// 2. DEFAULT ANNOUNCEMENTS
// =====================================

const defaultAnnouncements = [
    {
        title: "Hackathon Registration Open",
        description: "Registrations are now open for the annual college hackathon.",
        date: "31 December 2026"
    },
    {
        title: "Technical Workshop",
        description: "Join our upcoming workshop on Web Development.",
        date: "2 January 2027"
    },
    {
        title: "Sports Meet",
        description: "Inter-college sports competition registrations are open.",
        date: "5 January 2027"
    }
];


// =====================================
// 3. LOAD DATA FROM LOCAL STORAGE
// =====================================

let announcements = [...defaultAnnouncements];

try {
    const savedData = localStorage.getItem("announcements");

    if (savedData !== null) {
        const parsedData = JSON.parse(savedData);

        if (Array.isArray(parsedData)) {
            announcements = parsedData;
        }
    }
} catch (error) {
    console.error("Error loading announcements:", error);
}


// =====================================
// 4. SELECT HTML ELEMENTS
// =====================================

const container = document.getElementById("announcements");

const form = document.getElementById("announcementForm");


// =====================================
// 5. SAVE ANNOUNCEMENTS
// =====================================

function saveAnnouncements() {

    try {
        localStorage.setItem(
            "announcements",
            JSON.stringify(announcements)
        );

        console.log("Announcements saved successfully!");

    } catch (error) {

        console.error("Storage error:", error);

        alert("Unable to save announcements in this browser.");
    }
}


// =====================================
// 6. DISPLAY ANNOUNCEMENTS
// =====================================

function displayAnnouncements() {

    container.innerHTML = "";
    const searchText = document
    .getElementById("searchInput")
    .value.trim()
    .toLowerCase();

    announcements.forEach(function(item,index) {
        if (
    !item.title.toLowerCase().includes(searchText) &&
    !item.description.toLowerCase().includes(searchText)
) {
    return;
}

        // Create card
        const card = document.createElement("div");
        card.className = "card";

        // Create title
        const heading = document.createElement("h3");
        heading.textContent = item.title;

        // Create description
        const details = document.createElement("p");
        details.textContent = item.description;

        // Create date
        const eventDate = document.createElement("small");
        eventDate.textContent = item.date;

        // Add elements inside card
        const deleteButton = document.createElement("button");

deleteButton.textContent = "Delete";
deleteButton.className = "delete-btn";

deleteButton.addEventListener("click", function() {

    if (confirm("Are you sure you want to delete this announcement?")) {

        announcements.splice(index, 1);

        saveAnnouncements();

        displayAnnouncements();

    }

});
const editButton = document.createElement("button");

editButton.textContent = "Edit";
editButton.className = "edit-btn";

editButton.addEventListener("click", function() {

    const newTitle = prompt("Edit title:", item.title);

    if (newTitle === null) return;

    const newDescription = prompt(
        "Edit description:",
        item.description
    );

    if (newDescription === null) return;

    const newDate = prompt("Edit date:", item.date);

    if (newDate === null) return;

    if (!newTitle.trim() || !newDescription.trim() || !newDate.trim()) {
        alert("All fields are required.");
        return;
    }

    announcements[index] = {
        title: newTitle.trim(),
        description: newDescription.trim(),
        date: newDate.trim()
    };

    saveAnnouncements();

    displayAnnouncements();

});
card.append(heading, details, eventDate, editButton, deleteButton);     

        // Add card to webpage
        container.appendChild(card);

    });
}


// =====================================
// 7. ADD NEW ANNOUNCEMENT
// =====================================

form.addEventListener("submit", function(event) {

    event.preventDefault();

    const title =
        document.getElementById("title").value.trim();

    const description =
        document.getElementById("description").value.trim();

    const date =
        document.getElementById("date").value;


    // Check empty fields

    if (!title || !description || !date) {

        alert("Please fill all fields.");
        return;

    }


    // Format date

    const formattedDate = new Date(date + "T00:00:00")
        .toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });


    // Create announcement object

    const newAnnouncement = {
        title: title,
        description: description,
        date: formattedDate
    };


    // Add announcement to array

    announcements.push(newAnnouncement);


    // Save in local storage

    saveAnnouncements();


    // Update webpage

    displayAnnouncements();


    // Clear form

    form.reset();

});


// =====================================
// 8. LOAD CARDS WHEN WEBSITE OPENS
// =====================================

displayAnnouncements();
document.getElementById("searchInput")
    .addEventListener("input", displayAnnouncements);