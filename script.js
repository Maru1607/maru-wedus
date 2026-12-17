
// ==================================
// MARU.WEDUS - SUPABASE CONNECTION
// ==================================

const SUPABASE_URL = "https://xjooghzbioghnioisbct.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_lV9S7-5RbsSj3fZZMpF13w_v0GpoTj8";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

console.log("maru.wedus connected to Supabase!");

// ==================================
// WEBSITE ELEMENTS
// ==================================

const searchInput = document.querySelector(".search-box input");
const uploadButton = document.querySelectorAll(".actions button")[0];
const canvaButton = document.querySelectorAll(".actions button")[1];
const collection = document.querySelector(".collection");

const loginSection = document.getElementById("loginSection");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");

const websiteHeader = document.querySelector("header");
const websiteMain = document.querySelector("main");
const appLayout = document.querySelector(".app-layout");

// PDF Preview
const pdfModal = document.getElementById("pdfModal");
const pdfViewer = document.getElementById("pdfViewer");
const closePdfModal = document.getElementById("closePdfModal");

// Image Preview
const imageModal = document.getElementById("imageModal");
const imageViewer = document.getElementById("imageViewer");
const closeImageModal = document.getElementById("closeImageModal");

// ==================================
// CATEGORY DROPDOWN
// ==================================

uploadButton.textContent = "＋ Upload File";

const categorySelect = document.createElement("select");
categorySelect.id = "fileCategory";

const categories = [
    "Uncategorized",
    "Lecture Notes",
    "Assignments",
    "Presentations",
    "Research",
    "Personal"
];

categories.forEach(category => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    categorySelect.appendChild(option);
});

categorySelect.style.padding = "10px";
categorySelect.style.marginRight = "10px";
categorySelect.style.background = "#292932";
categorySelect.style.color = "white";
categorySelect.style.border = "1px solid #444";
categorySelect.style.borderRadius = "8px";

uploadButton.parentElement.insertBefore(
    categorySelect,
    uploadButton
);

// ==================================
// CREATE FILE INPUT
// ==================================

const fileInput = document.createElement("input");

fileInput.type = "file";
fileInput.accept = "*/*";
fileInput.hidden = true;

document.body.appendChild(fileInput);

// ==================================
// LOGIN SYSTEM
// ==================================

let dashboardVisible = false;

function showLogin() {
    dashboardVisible = false;

    loginSection.style.display = "flex";
    appLayout.style.display = "none";
}

async function showDashboard() {
    if (dashboardVisible) return;

    dashboardVisible = true;

    loginSection.style.display = "none";
    appLayout.style.display = "flex";
    websiteHeader.style.display = "flex";
    websiteMain.style.display = "block";

    addLogoutButton();

    await loadCollection();
}

async function checkLogin() {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
        loginMessage.textContent = error.message;
        showLogin();
        return;
    }

    if (data.session) {
        await showDashboard();
    } else {
        showLogin();
    }
}

// LOGIN FORM
loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const email = document.getElementById("loginEmail").value;
    const password = document.getElementById("loginPassword").value;
    const loginButton = document.getElementById("loginButton");

    loginButton.disabled = true;
    loginButton.textContent = "Signing in...";
    loginMessage.textContent = "";

    const { error } = await supabaseClient.auth.signInWithPassword({
        email: email,
        password: password
    });

    loginButton.disabled = false;
    loginButton.textContent = "Sign In";

    if (error) {
        loginMessage.textContent = error.message;
        return;
    }

    loginForm.reset();
    await showDashboard();
});

// LOGOUT BUTTON
function addLogoutButton() {
    if (document.getElementById("logoutButton")) return;

    const button = document.createElement("button");

    button.id = "logoutButton";
    button.textContent = "Sign Out";
    button.style.padding = "10px 16px";
    button.style.background = "#292932";
    button.style.color = "white";
    button.style.border = "1px solid #444";
    button.style.borderRadius = "8px";
    button.style.cursor = "pointer";

    button.addEventListener("click", async function() {
        const { error } = await supabaseClient.auth.signOut();

        if (error) {
            alert(error.message);
            return;
        }

        showLogin();
    });

        websiteHeader.appendChild(button);
}

// AUTH STATE LISTENER
supabaseClient.auth.onAuthStateChange(function(event, session) {
    if (event === "SIGNED_OUT" || !session) {
        showLogin();
    }
});

// ==================================
// UPLOAD FILE
// ==================================

uploadButton.addEventListener("click", function() {
    fileInput.click();
});

fileInput.addEventListener("change", async function() {
    const file = fileInput.files[0];

    if (!file) return;

    const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !userData.user) {
        alert("Please sign in again.");
        fileInput.value = "";
        return;
    }

    const userId = userData.user.id;

    const safeName = file.name.replace(/[^\w.-]/g, "_");
    const filePath = userId + "/" + Date.now() + "_" + safeName;

    uploadButton.disabled = true;
    uploadButton.textContent = "Uploading...";

    const { error: uploadError } = await supabaseClient.storage
        .from("pdf-files")
        .upload(filePath, file);

    if (uploadError) {
        alert("Upload failed: " + uploadError.message);

        uploadButton.disabled = false;
        uploadButton.textContent = "＋ Upload File";
        fileInput.value = "";
        return;
    }

    const { error: databaseError } = await supabaseClient
        .from("library_items")
        .insert({
            title: file.name,
            item_type: "file",
            file_path: filePath,
            file_type: file.type || "application/octet-stream",
            file_size: file.size,
            category: categorySelect.value
        });

    if (databaseError) {
        await supabaseClient.storage
            .from("pdf-files")
            .remove([filePath]);

        alert("Could not save file information: " + databaseError.message);

    } else {
        alert("File uploaded successfully!");
        await loadCollection();
    }

    uploadButton.disabled = false;
    uploadButton.textContent = "＋ Upload File";
    fileInput.value = "";
});


// ==================================
// ADD CANVA LINK
// ==================================

canvaButton.addEventListener("click", async function() {
    let link = prompt("Paste your Canva presentation link:");

    if (!link) return;

    link = link.trim();

    // Add HTTPS automatically if missing
    if (!/^https?:\/\//i.test(link)) {
        link = "https://" + link;
    }

    let url;

    try {
        url = new URL(link);
    } catch {
        alert("Invalid link. Please check your Canva link.");
        return;
    }

    // Accept official Canva domains
    const isCanva =
    url.protocol === "https:" &&
    (
        url.hostname === "canva.com" ||
        url.hostname.endsWith(".canva.com") ||
        url.hostname === "canva.link"
    );

    if (!isCanva) {
        alert("This is not an official Canva link.");
        return;
    }

    const title = prompt("Enter a name for this presentation:");

    if (!title || !title.trim()) return;

    const { error } = await supabaseClient
        .from("library_items")
        .insert({
            title: title.trim(),
            item_type: "canva",
            external_url: url.href,
            category: "Presentations"
        });

    if (error) {
        alert("Could not save Canva link: " + error.message);
        return;
    }

    alert("Canva link saved successfully!");
    await loadCollection();
});


// ==================================
// LOAD COLLECTION
// ==================================

async function loadCollection() {
    collection.querySelectorAll(".collection-item, .empty")
        .forEach(item => item.remove());

    const { data, error } = await supabaseClient
        .from("library_items")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        showEmptyMessage("Could not load collection: " + error.message);
        return;
    }

    const items = data || [];

    document.getElementById("totalFiles").textContent =
        items.filter(item => item.item_type === "file").length;

    document.getElementById("totalCanva").textContent =
        items.filter(item => item.item_type === "canva").length;

    document.getElementById("totalItems").textContent =
        items.length;

    if (items.length === 0) {
        showEmptyMessage(
            "Your collection is empty. Start by adding your first file or link."
        );
        return;
    }

    for (const item of items) {
        let openURL = "";

        if (item.item_type === "file") {
            const { data: signedData, error: signedError } =
                await supabaseClient.storage
                    .from("pdf-files")
                    .createSignedUrl(item.file_path, 3600);

            if (signedError) {
                console.error(signedError);
                continue;
            }

            openURL = signedData.signedUrl;
        } else {
            openURL = item.external_url;
        }

        displayItem(item, openURL);
    }

    filterCollection();
}

// ==================================
// DISPLAY COLLECTION ITEMS
// ==================================

function displayItem(item, openURL) {
    const card = document.createElement("div");

    card.className = "empty collection-item";
    card.dataset.itemType = item.item_type;
    card.dataset.category = item.category || "Uncategorized";
    card.style.marginBottom = "12px";
    card.style.textAlign = "left";

    // TITLE AND ICON
    const title = document.createElement("p");
    const itemIcon = document.createElement("span");

    if (item.item_type === "canva") {
        itemIcon.textContent = "🎨 ";
    } else {
        const extension = item.title.includes(".")
            ? item.title.split(".").pop().toLowerCase()
            : "";

        const fileIcons = {
            pdf: "📕 ",
            doc: "📝 ",
            docx: "📝 ",
            ppt: "📊 ",
            pptx: "📊 ",
            xls: "📗 ",
            xlsx: "📗 ",
            csv: "📗 ",
            jpg: "🖼️ ",
            jpeg: "🖼️ ",
            png: "🖼️ ",
            gif: "🖼️ ",
            webp: "🖼️ ",
            bmp: "🖼️ ",
            svg: "🖼️ ",
            mp4: "🎬 ",
            mp3: "🎵 ",
            zip: "📦 ",
            rar: "📦 ",
            txt: "📄 "
        };

        itemIcon.textContent = fileIcons[extension] || "📄 ";
    }

    title.append(
        itemIcon,
        document.createTextNode(item.title)
    );

    // FILE TYPE AND SIZE
    const label = document.createElement("small");

    if (item.item_type === "file") {
        const size = item.file_size
            ? (item.file_size / 1024 / 1024).toFixed(2) + " MB"
            : "";

        const extension = item.title.includes(".")
            ? item.title.split(".").pop().toUpperCase()
            : "FILE";

        label.textContent = extension + " • " + size;
    } else {
        label.textContent = "CANVA PRESENTATION";
    }

    // CATEGORY LABEL
    const categoryLabel = document.createElement("small");

    categoryLabel.textContent =
        "Category: " + (item.category || "Uncategorized");

    categoryLabel.style.display = "block";
    categoryLabel.style.marginTop = "6px";
    categoryLabel.style.color = "#a5a5ff";

    // UPLOAD DATE
    const dateLabel = document.createElement("small");

    const itemDate = new Date(item.created_at);

    dateLabel.textContent = " • " +
        itemDate.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });

    dateLabel.style.marginLeft = "8px";

    // OPEN FILE OR CANVA
    const openLink = document.createElement("a");

    const isPdf =
        item.item_type === "file" &&
        (
            item.title.toLowerCase().endsWith(".pdf") ||
            item.file_type === "application/pdf"
        );

    const isImage =
        item.item_type === "file" &&
        (
            item.file_type?.startsWith("image/") ||
            /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i.test(item.title)
        );

    if (isPdf) {
        openLink.href = "#";

        openLink.addEventListener("click", function(event) {
            event.preventDefault();

            pdfViewer.src = openURL;
            pdfModal.style.display = "flex";
        });

    } else if (isImage) {
        openLink.href = "#";

        openLink.addEventListener("click", function(event) {
            event.preventDefault();

            imageViewer.src = openURL;
            imageModal.style.display = "flex";
        });

    } else {
        openLink.href = openURL;
        openLink.target = "_blank";
    }

    openLink.rel = "noopener noreferrer";

    openLink.textContent =
        item.item_type === "file"
            ? "Preview / Open File"
            : "Open Canva";

    openLink.style.display = "inline-block";
    openLink.style.marginTop = "12px";
    openLink.style.color = "#9d9dff";

    // DOWNLOAD BUTTON
    let downloadLink = null;

    if (item.item_type === "file") {
        downloadLink = document.createElement("a");

        downloadLink.href = openURL;
        downloadLink.download = item.title;
        downloadLink.textContent = "Download";

        downloadLink.style.marginLeft = "10px";
        downloadLink.style.color = "#a5a5ff";
        downloadLink.style.fontSize = "13px";
        downloadLink.style.textDecoration = "none";
    }

    
    // EDIT BUTTON
    const editButton = document.createElement("button");

    editButton.textContent = "Edit";
    editButton.style.marginLeft = "10px";
    editButton.style.padding = "6px 12px";
    editButton.style.background = "#292932";
    editButton.style.color = "white";
    editButton.style.border = "1px solid #444";
    editButton.style.borderRadius = "7px";
    editButton.style.cursor = "pointer";

    editButton.addEventListener("click", async function() {
        const newTitle = prompt("Enter new name:", item.title);

        if (!newTitle || !newTitle.trim()) return;

        const newCategory = prompt(
            "Enter category:\nUncategorized\nLecture Notes\nAssignments\nPresentations\nResearch\nPersonal",
            item.category || "Uncategorized"
        );

        if (!newCategory) return;

        if (!categories.includes(newCategory)) {
            alert("Invalid category. Please use one of the listed categories.");
            return;
        }

        const { error } = await supabaseClient
            .from("library_items")
            .update({
                title: newTitle.trim(),
                category: newCategory
            })
            .eq("id", item.id);

        if (error) {
            alert("Could not update item: " + error.message);
            return;
        }

        alert("Item updated successfully!");
        await loadCollection();
    });


    // DELETE BUTTON
    const deleteButton = document.createElement("button");

    deleteButton.textContent = "Delete";
    deleteButton.style.marginLeft = "10px";
    deleteButton.style.padding = "6px 12px";
    deleteButton.style.background = "#392326";
    deleteButton.style.color = "#ffaaaa";
    deleteButton.style.border = "1px solid #654044";
    deleteButton.style.borderRadius = "7px";
    deleteButton.style.cursor = "pointer";

    deleteButton.addEventListener("click", async function() {
        const confirmed = confirm("Delete this item?");

        if (!confirmed) return;

        if (item.item_type === "file") {
            const { error: storageError } = await supabaseClient.storage
                .from("pdf-files")
                .remove([item.file_path]);

            if (storageError) {
                alert("Could not delete file: " + storageError.message);
                return;
            }
        }

        const { error: deleteError } = await supabaseClient
            .from("library_items")
            .delete()
            .eq("id", item.id);

        if (deleteError) {
            alert("Could not delete item: " + deleteError.message);
            return;
        }

        await loadCollection();
    });

    // ADD EVERYTHING TO CARD
    if (item.item_type === "file") {
        card.append(
            title,
            label,
            categoryLabel,
            dateLabel,
            document.createElement("br"),
            openLink,
            downloadLink,
            editButton,
            deleteButton
        );
    } else {
        card.append(
            title,
            label,
            categoryLabel,
            dateLabel,
            document.createElement("br"),
            openLink,
            editButton,
            deleteButton
        );
    }

    collection.appendChild(card);
}

// ==================================
// EMPTY COLLECTION MESSAGE
// ==================================

function showEmptyMessage(message) {
    const empty = document.createElement("div");

    empty.className = "empty";

    const paragraph = document.createElement("p");
    paragraph.textContent = message;

    empty.appendChild(paragraph);
    collection.appendChild(empty);
}

// ==================================
// SEARCH + SIDEBAR FILTER
// ==================================

let currentFilter = "all";
const categoryFilter = document.getElementById("categoryFilter");

function filterCollection() {
    const keyword = searchInput.value.toLowerCase().trim();
    const selectedCategory = categoryFilter.value;

    const items = collection.querySelectorAll(".collection-item");

    items.forEach(item => {
        const text = item.textContent.toLowerCase();

        const matchesSearch = text.includes(keyword);

        const matchesFilter =
            currentFilter === "all" ||
            item.dataset.itemType === currentFilter;

        const matchesCategory =
            selectedCategory === "all" ||
            item.dataset.category === selectedCategory;

        item.style.display =
            matchesSearch && matchesFilter && matchesCategory
                ? ""
                : "none";
    });
}


// SEARCH
searchInput.addEventListener("input", filterCollection);
categoryFilter.addEventListener("change", filterCollection);
// SIDEBAR
const sidebarLinks = document.querySelectorAll(".nav-link");

sidebarLinks.forEach(link => {
    link.addEventListener("click", function(event) {
        event.preventDefault();

        sidebarLinks.forEach(item => {
            item.classList.remove("active");
        });

        this.classList.add("active");

        currentFilter = this.dataset.filter || "all";

        searchInput.value = "";

        filterCollection();
    });
});

// ==================================
// PDF PREVIEW MODAL
// ==================================

closePdfModal.addEventListener("click", function() {
    pdfModal.style.display = "none";
    pdfViewer.src = "";
});

pdfModal.addEventListener("click", function(event) {
    if (event.target === pdfModal) {
        pdfModal.style.display = "none";
        pdfViewer.src = "";
    }
});

// ==================================
// IMAGE PREVIEW MODAL
// ==================================

closeImageModal.addEventListener("click", function() {
    imageModal.style.display = "none";
    imageViewer.src = "";
});

imageModal.addEventListener("click", function(event) {
    if (event.target === imageModal) {
        imageModal.style.display = "none";
        imageViewer.src = "";
    }
});

// ==================================
// CLOSE PREVIEWS USING ESCAPE
// ==================================

document.addEventListener("keydown", function(event) {
    if (event.key === "Escape") {
        pdfModal.style.display = "none";
        pdfViewer.src = "";

        imageModal.style.display = "none";
        imageViewer.src = "";
    }
});

// ==================================
// START WEBSITE
// ==================================

checkLogin();
