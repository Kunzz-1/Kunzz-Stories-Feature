let stories = [];
let currentIndex = 0;
let autoAdvanceTimer = null;
let progressInterval = null;

// IndexedDB Setup
let db;
const request = indexedDB.open("StoriesDB", 1);

request.onupgradeneeded = function (e) {
  db = e.target.result;
  if (!db.objectStoreNames.contains("stories")) {
    db.createObjectStore("stories", { keyPath: "id" });
  }
};

request.onsuccess = function (e) {
  db = e.target.result;
  loadStories();
};

request.onerror = function () {
  console.error("IndexedDB error");
};

// Save Story
function saveStory(story) {
  // Add user property, e.g., "kunzz"
  story.user = "kunzz";
  const tx = db.transaction("stories", "readwrite");
  tx.objectStore("stories").put(story);
  tx.oncomplete = () => loadStories();
}

// Load Stories
function loadStories() {
  const tx = db.transaction("stories", "readonly");
  const store = tx.objectStore("stories");
  const req = store.getAll();

  req.onsuccess = function () {
    const now = Date.now();
    stories = req.result.filter((s) => now - s.createdAt < 24 * 60 * 60 * 1000);
    renderStories();
    renderStoriesProgress();
    cleanupExpired();
  };
}

// Remove expired stories
function cleanupExpired() {
  const now = Date.now();
  const tx = db.transaction("stories", "readwrite");
  const store = tx.objectStore("stories");

  stories.forEach((story) => {
    if (now - story.createdAt >= 24 * 60 * 60 * 1000) {
      store.delete(story.id);
    }
  });
}

// Render story bar
function renderStories() {
  const storyBar = document.getElementById("storyBar");
  storyBar.innerHTML = `<div class="story add-story" onclick="document.getElementById('fileInput').click()">+</div>`;

  // Group stories by user
  const userStories = {};
  stories.forEach((story) => {
    if (!userStories[story.user]) userStories[story.user] = [];
    userStories[story.user].push(story);
  });

  Object.keys(userStories).forEach((user, index) => {
    const div = document.createElement("div");
    div.className = "story";
    div.dataset.index = index;

    // Show first story's image/video as preview
    const firstStory = userStories[user][0];
    if (firstStory.type === "image") {
      div.innerHTML += `<img src="${firstStory.content}" alt="story">`;
    } else {
      const videoURL = URL.createObjectURL(firstStory.content);
      div.innerHTML += `<video src="${videoURL}" muted></video>`;
    }

    // Clicking opens all stories for this user
    div.onclick = () => openUserStories(userStories[user]);
    storyBar.appendChild(div);
  });
}

// Show all stories for a user
function openUserStories(storiesForUser) {
  let userStoryIndex = 0;

  function showStory(idx) {
    currentIndex = idx;
    const viewer = document.getElementById("storyViewer");
    const content = document.getElementById("storyContent");
    viewer.style.display = "flex";
    content.innerHTML = "";

    renderStoriesProgressUser(storiesForUser);

    const story = storiesForUser[idx];
    if (story.type === "image") {
      const img = document.createElement("img");
      img.src = story.content;
      content.appendChild(img);
    } else {
      const video = document.createElement("video");
      video.src = URL.createObjectURL(story.content);
      video.controls = true;
      video.autoplay = true;
      content.appendChild(video);
    }

    resetAutoAdvanceUser();
    startStoriesProgressUser(idx, storiesForUser.length);
  }

  function nextUserStory() {
    if (userStoryIndex < storiesForUser.length - 1) {
      userStoryIndex++;
      showStory(userStoryIndex);
    } else {
      closeStory();
    }
  }

  function prevUserStory() {
    if (userStoryIndex > 0) {
      userStoryIndex--;
      showStory(userStoryIndex);
    }
  }

  function resetAutoAdvanceUser() {
    clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = setTimeout(() => {
      nextUserStory();
    }, 30000);
  }

  // Progress bar for user stories
  function renderStoriesProgressUser(storiesForUser) {
    const progressBar = document.getElementById("storiesProgress");
    progressBar.innerHTML = "";
    storiesForUser.forEach((story, idx) => {
      const segment = document.createElement("div");
      segment.className = "stories-progress-segment";
      segment.innerHTML = `<div class="stories-progress-fill" id="stories-progress-fill-${idx}"></div>`;
      progressBar.appendChild(segment);
    });
  }

  function startStoriesProgressUser(index, total) {
    document.querySelectorAll(".stories-progress-fill").forEach((fill, idx) => {
      fill.style.width = idx < index ? "100%" : "0%";
    });

    const fill = document.getElementById(`stories-progress-fill-${index}`);
    if (!fill) return;
    let width = 0;
    const duration = 30000;
    const step = 100;
    const increment = (step / duration) * 100;
    clearInterval(progressInterval);
    progressInterval = setInterval(() => {
      if (width >= 100) {
        fill.style.width = "100%";
        clearInterval(progressInterval);
      } else {
        width += increment;
        fill.style.width = width + "%";
      }
    }, step);
  }

  // Initial show
  showStory(userStoryIndex);

  // Override navigation for user stories
  window.nextStory = nextUserStory;
  window.prevStory = prevUserStory;
}

// Progress Bar Logic for Story Bar
function startStoryBarProgress(index) {
  // Reset all progress bars
  document.querySelectorAll(".story-progress-bar").forEach((bar) => {
    bar.style.width = "0%";
    bar.classList.remove("active");
  });

  // Animate the active story's progress bar
  const progressBar = document.getElementById(`story-progress-${index}`);
  if (!progressBar) return;
  progressBar.classList.add("active");
  let width = 0;
  const duration = 30000;
  const step = 100;
  const increment = (step / duration) * 100;
  clearInterval(progressInterval);
  progressInterval = setInterval(() => {
    if (width >= 100) {
      progressBar.style.width = "100%";
      clearInterval(progressInterval);
    } else {
      width += increment;
      progressBar.style.width = width + "%";
    }
  }, step);
}

// Close story
function closeStory() {
  document.getElementById("storyViewer").style.display = "none";
  clearTimeout(autoAdvanceTimer);
  clearInterval(progressInterval);
}

// Navigation
function nextStory() {
  if (currentIndex < stories.length - 1) {
    openStory(currentIndex + 1);
  } else {
    closeStory();
  }
}

function prevStory() {
  if (currentIndex > 0) {
    openStory(currentIndex - 1);
  }
}

// Auto-advance every 30 seconds
function resetAutoAdvance() {
  clearTimeout(autoAdvanceTimer);
  autoAdvanceTimer = setTimeout(() => {
    nextStory();
  }, 30000);
}

// Progress Bar Logic
function startProgressBar() {
  clearInterval(progressInterval);
  const progressBar = document.getElementById("progressBar");
  let width = 0;
  const duration = 30000; // 30s
  const step = 100; // update every 100ms
  const increment = (step / duration) * 100;

  progressInterval = setInterval(() => {
    if (width >= 100) {
      clearInterval(progressInterval);
    } else {
      width += increment;
      progressBar.style.width = width + "%";
    }
  }, step);
}

// Handle Upload
document.getElementById("fileInput").addEventListener("change", function (e) {
  const file = e.target.files[0];
  if (!file) return;

  const id = Date.now();
  const createdAt = Date.now();

  if (file.type.startsWith("image/")) {
    // Convert image to Base64
    const reader = new FileReader();
    reader.onload = function (event) {
      const story = {
        id,
        type: "image",
        content: event.target.result,
        createdAt,
      };
      saveStory(story);
    };
    reader.readAsDataURL(file);
  } else if (file.type.startsWith("video/")) {
    // Store video as Blob
    const story = { id, type: "video", content: file, createdAt };
    saveStory(story);
  }

  e.target.value = ""; // reset input
});

// Swipe Support (Mobile)
let touchStartX = 0;
let touchEndX = 0;

document
  .getElementById("storyViewer")
  .addEventListener("touchstart", function (e) {
    touchStartX = e.changedTouches[0].screenX;
  });

document
  .getElementById("storyViewer")
  .addEventListener("touchend", function (e) {
    touchEndX = e.changedTouches[0].screenX;
    handleSwipe();
  });

function handleSwipe() {
  if (touchEndX < touchStartX - 50) {
    nextStory(); // swipe left → next
  }
  if (touchEndX > touchStartX + 50) {
    prevStory(); // swipe right → previous
  }
}

// Keyboard Support (Laptop/Desktop)
document.addEventListener("keydown", function (e) {
  if (document.getElementById("storyViewer").style.display === "flex") {
    if (e.key === "ArrowRight") nextStory();
    if (e.key === "ArrowLeft") prevStory();
    if (e.key === "Escape") closeStory();
  }
});
