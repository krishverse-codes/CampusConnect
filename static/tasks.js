const taskList = document.getElementById("taskList");
const taskForm = document.getElementById("taskForm");
const taskMessage = document.getElementById("taskMessage");


// Common API function

async function taskRequest(url, options = {}) {

    const response = await fetch(url, options);

    if (response.status === 401) {
        window.location.href = "/auth";
        throw new Error("Please login first");
    }

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Request failed");
    }

    return data;
}


// Load tasks

async function loadTasks() {

    try {
        const tasks = await taskRequest("/api/tasks");

        document.getElementById("totalTasks").textContent =
            tasks.length;

        document.getElementById("pendingTasks").textContent =
            tasks.filter(task => !task.completed).length;

        document.getElementById("completedTasks").textContent =
            tasks.filter(task => task.completed).length;

        taskList.innerHTML = "";

        if (tasks.length === 0) {
            taskList.textContent = "No tasks yet. Add your first task!";
            return;
        }

        tasks.forEach(function(task) {

            const item = document.createElement("div");
            item.className = "task-item";

            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = Boolean(task.completed);
            checkbox.setAttribute("aria-label", "Mark task complete");

            checkbox.onchange = function() {
                updateTask(task.id, checkbox.checked);
            };

            const details = document.createElement("div");
            details.className = "task-details";

            const title = document.createElement("h3");
            title.textContent = task.title;

            if (task.completed) {
                title.className = "task-completed";
            }

            const deadline = document.createElement("p");
            deadline.textContent = "Deadline: " + task.deadline;

            const overdue =
                new Date(task.deadline + "T23:59:59") < new Date();

            if (overdue && !task.completed) {
                deadline.className = "task-overdue";
                deadline.textContent += " (Overdue)";
            }

            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";
            deleteButton.className = "delete-btn";

            deleteButton.onclick = function() {
                deleteTask(task.id);
            };

            details.append(title, deadline);
            item.append(checkbox, details, deleteButton);
            taskList.appendChild(item);
        });

    } catch (error) {
        taskMessage.textContent = error.message;
    }
}


// Add task

taskForm.addEventListener("submit", async function(event) {

    event.preventDefault();
    taskMessage.textContent = "";

    const data = {
        title: document.getElementById("taskTitle").value.trim(),
        deadline: document.getElementById("taskDeadline").value
    };

    try {
        await taskRequest("/api/tasks", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        });

        taskForm.reset();
        await loadTasks();

    } catch (error) {
        taskMessage.textContent = error.message;
    }

});


// Mark task complete or pending

async function updateTask(id, completed) {

    taskMessage.textContent = "";

    try {
        await taskRequest(`/api/tasks/${id}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ completed })
        });

        await loadTasks();

    } catch (error) {
        taskMessage.textContent = error.message;
        await loadTasks();
    }
}


// Delete task

async function deleteTask(id) {

    if (!confirm("Delete this task?")) return;

    taskMessage.textContent = "";

    try {
        await taskRequest(`/api/tasks/${id}`, {
            method: "DELETE"
        });

        await loadTasks();

    } catch (error) {
        taskMessage.textContent = error.message;
    }
}


loadTasks();