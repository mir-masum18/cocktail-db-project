// ===== Settings =====
const API_URL = "https://www.thecocktaildb.com/api/json/v1/1";
const CARDS_PER_PAGE = 30;
const MAX_SELECTED = 7;
const DEFAULT_COUNT = 20;

// ===== Data kept while the page is open =====
let allDrinks = [];       // results of the latest load or search
let selectedDrinks = [];  // objects like { id, name }
let currentPage = 1;
let latestDetailsId = ""; // the drink the modal should be showing

// ===== Page elements =====
const searchInput = document.getElementById("searchInput");
const searchButton = document.getElementById("searchButton");
const drinkList = document.getElementById("drinkList");
const spinner = document.getElementById("spinner");
const message = document.getElementById("message");
const resultTitle = document.getElementById("resultTitle");
const resultCount = document.getElementById("resultCount");
const pagination = document.getElementById("pagination");
const prevButton = document.getElementById("prevButton");
const nextButton = document.getElementById("nextButton");
const pageInfo = document.getElementById("pageInfo");
const selectedList = document.getElementById("selectedList");
const clearButton = document.getElementById("clearButton");
const modalBody = document.getElementById("modalBody");
const modalTitle = document.getElementById("modalTitle");

// ===== Helpers =====

// Makes API text safe to put inside innerHTML
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text || "";
  return div.innerHTML.replaceAll('"', "&quot;");
}

// Gets JSON from the API and always returns an array of drinks
async function fetchDrinks(path) {
  const response = await fetch(API_URL + path);
  if (!response.ok) {
    throw new Error("Request failed with status " + response.status);
  }
  const data = await response.json();
  return Array.isArray(data.drinks) ? data.drinks : [];
}

function showMessage(title, text) {
  message.innerHTML = `<div class="display-5">🍹</div><h3 class="h5"></h3><p class="mb-0"></p>`;
  message.querySelector("h3").textContent = title;
  message.querySelector("p").textContent = text;
  message.classList.remove("d-none");
}

function setLoading(isLoading) {
  spinner.classList.toggle("d-none", !isLoading);
  searchButton.disabled = isLoading;
  if (isLoading) {
    drinkList.innerHTML = "";
    message.classList.add("d-none");
    pagination.classList.add("d-none");
    resultCount.textContent = "Searching…";
  }
}

// ===== Loading and searching =====

async function loadDefaultDrinks() {
  setLoading(true);
  try {
    // "margarita" returns fewer than 20 drinks, so a second search fills the rest
    const margaritas = await fetchDrinks("/search.php?s=margarita");
    const extras = await fetchDrinks("/search.php?s=a");

    // Skip any drink that is already in the margarita list
    const newExtras = extras.filter(
      (extra) => !margaritas.some((drink) => drink.idDrink === extra.idDrink)
    );
    showResults(margaritas.concat(newExtras).slice(0, DEFAULT_COUNT), "Popular drinks");
  } catch (error) {
    showError(error);
  }
  setLoading(false);
}

async function searchDrinks() {
  if (searchButton.disabled) return; // a request is already running

  const name = searchInput.value.trim();
  if (name === "") {
    loadDefaultDrinks();
    return;
  }

  setLoading(true);
  try {
    const drinks = await fetchDrinks("/search.php?s=" + encodeURIComponent(name));
    showResults(drinks, `Results for “${name}”`);
  } catch (error) {
    showError(error);
  }
  setLoading(false);
}

function showResults(drinks, title) {
  allDrinks = drinks;
  currentPage = 1; // every new list starts on page 1
  resultTitle.textContent = title;
  resultCount.textContent = "Total results: " + drinks.length;
  displayPage();

  if (drinks.length === 0) {
    showMessage("No Drinks Found!", "Check the spelling or try another name.");
  }
}

function showError(error) {
  console.error(error);
  allDrinks = [];
  resultCount.textContent = "Total results: 0";
  showMessage("Could not load drinks", "Check your internet connection, then press Search again.");
}

// ===== Cards and pagination =====

function createCard(drink) {
  const isSelected = selectedDrinks.some((item) => item.id === drink.idDrink);
  const instructions = drink.strInstructions || "No instructions";
  const shortText = instructions.slice(0, 15) + "...";

  return `
    <div class="col-sm-6 col-xl-4">
      <div class="card drink-card h-100">
        <img src="${escapeHtml(drink.strDrinkThumb)}" class="card-img-top" alt="${escapeHtml(drink.strDrink)}" loading="lazy">
        <div class="card-body d-flex flex-column">
          <h3 class="h5">${escapeHtml(drink.strDrink)}</h3>
          <p class="mb-2"><span class="badge text-bg-light border">${escapeHtml(drink.strCategory)}</span></p>
          <p class="text-muted small">${escapeHtml(shortText)}</p>
          <div class="d-grid gap-2 mt-auto">
            <button class="btn ${isSelected ? "btn-success" : "btn-add"}" data-action="add" data-id="${drink.idDrink}" ${isSelected ? "disabled" : ""}>
              ${isSelected ? "Selected" : "Add to Group"}
            </button>
            <button class="btn btn-outline-dark" data-action="details" data-id="${drink.idDrink}">Details</button>
          </div>
        </div>
      </div>
    </div>`;
}

function displayPage() {
  const totalPages = Math.ceil(allDrinks.length / CARDS_PER_PAGE);
  const start = (currentPage - 1) * CARDS_PER_PAGE;
  const pageDrinks = allDrinks.slice(start, start + CARDS_PER_PAGE);

  drinkList.innerHTML = pageDrinks.map(createCard).join("");

  pagination.classList.toggle("d-none", allDrinks.length === 0);
  pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;
  prevButton.disabled = currentPage === 1;
  nextButton.disabled = currentPage >= totalPages;
}

function changePage(step) {
  currentPage += step;
  displayPage();
  document.getElementById("drinks").scrollIntoView();
}

// ===== Selected drinks group =====

function addToGroup(id) {
  if (selectedDrinks.some((item) => item.id === id)) return; // no duplicates

  if (selectedDrinks.length >= MAX_SELECTED) {
    alert("You can select maximum 7 drinks!");
    return;
  }

  const drink = allDrinks.find((item) => item.idDrink === id);
  selectedDrinks.push({ id: drink.idDrink, name: drink.strDrink });
  updateGroup();
}

function removeFromGroup(id) {
  selectedDrinks = selectedDrinks.filter((item) => item.id !== id);
  updateGroup();
}

function clearGroup() {
  selectedDrinks = [];
  updateGroup();
}

// Redraws the list, the counts and the card buttons from the array
function updateGroup() {
  selectedList.innerHTML = selectedDrinks
    .map((drink) => `
      <li class="list-group-item d-flex align-items-center gap-2">
        <span class="flex-grow-1">${escapeHtml(drink.name)}</span>
        <button class="btn btn-sm btn-outline-danger" data-id="${drink.id}">Remove</button>
      </li>`)
    .join("");

  document.getElementById("selectedCount").textContent = selectedDrinks.length;
  document.getElementById("navCount").textContent = selectedDrinks.length;
  document.getElementById("emptyGroup").classList.toggle("d-none", selectedDrinks.length > 0);
  clearButton.disabled = selectedDrinks.length === 0;

  // Stay on the same page while the buttons are refreshed
  if (allDrinks.length > 0 && !searchButton.disabled) displayPage();
}

// ===== Details modal =====

async function showDetails(id) {
  latestDetailsId = id;
  modalTitle.textContent = "Drink details";
  modalBody.innerHTML = `<div class="text-center py-5"><div class="spinner-border spinner-color"></div></div>`;
  bootstrap.Modal.getOrCreateInstance(document.getElementById("detailsModal")).show();

  try {
    const drinks = await fetchDrinks("/lookup.php?i=" + id);
    if (id !== latestDetailsId) return; // another drink was opened meanwhile
    if (drinks.length === 0) throw new Error("Drink not found");
    displayDetails(drinks[0]);
  } catch (error) {
    console.error(error);
    if (id !== latestDetailsId) return;
    modalBody.innerHTML = `<div class="alert alert-danger">Could not load the details. Close this window and try again.</div>`;
  }
}

function displayDetails(drink) {
  // The API stores ingredients as strIngredient1 ... strIngredient15
  let ingredients = "";
  for (let i = 1; i <= 15; i++) {
    const ingredient = drink["strIngredient" + i];
    const measure = drink["strMeasure" + i] || "As needed";
    if (ingredient) {
      ingredients += `<tr><td>${escapeHtml(ingredient)}</td><td>${escapeHtml(measure)}</td></tr>`;
    }
  }

  modalTitle.textContent = drink.strDrink;
  modalBody.innerHTML = `
    <div class="row g-4">
      <div class="col-md-5">
        <img src="${escapeHtml(drink.strDrinkThumb)}" class="img-fluid modal-image" alt="${escapeHtml(drink.strDrink)}">
      </div>
      <div class="col-md-7">
        <h3 class="h4">${escapeHtml(drink.strDrink)}</h3>
        <p class="mb-1"><strong>Category:</strong> ${escapeHtml(drink.strCategory)}</p>
        <p class="mb-1"><strong>Type:</strong> ${escapeHtml(drink.strAlcoholic)}</p>
        <p><strong>Glass:</strong> ${escapeHtml(drink.strGlass)}</p>
        <table class="table table-sm">
          <thead><tr><th>Ingredient</th><th>Measurement</th></tr></thead>
          <tbody>${ingredients}</tbody>
        </table>
      </div>
    </div>
    <h4 class="h6 mt-3">Instructions</h4>
    <p class="mb-0">${escapeHtml(drink.strInstructions)}</p>`;
}

// ===== Events =====
searchButton.addEventListener("click", searchDrinks);
searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") searchDrinks();
});
prevButton.addEventListener("click", () => changePage(-1));
nextButton.addEventListener("click", () => changePage(1));
clearButton.addEventListener("click", clearGroup);

// One listener handles the buttons of all cards, including new ones
drinkList.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.action === "add") addToGroup(button.dataset.id);
  if (button.dataset.action === "details") showDetails(button.dataset.id);
});

selectedList.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button) removeFromGroup(button.dataset.id);
});

// Start the website
loadDefaultDrinks();
