const API = "https://www.thecocktaildb.com/api/json/v1/1/";
const PER_PAGE = 30;
const MAX_SELECTED = 7;

let drinks = [];         // drinks from the latest search
let selectedDrinks = []; // the group: { id, name }
let currentPage = 1;
let latestSearch = 0;    // lets us ignore slow, outdated responses
let latestDetails = 0;

// Shortcut for getting an element by its id
const el = (id) => document.getElementById(id);

// Make API text safe to put inside HTML
function escapeHTML(text) {
  const div = document.createElement("div");
  div.textContent = text || "";
  return div.innerHTML.replace(/"/g, "&quot;");
}

// ---------- API ----------
async function fetchDrinks(path) {
  const response = await fetch(API + path);
  if (!response.ok) throw new Error("Request failed");
  const data = await response.json();
  return Array.isArray(data.drinks) ? data.drinks : [];
}

// Join lists and remove drinks that appear twice (same id)
function removeDuplicates(list) {
  return list.filter((drink, index) =>
    list.findIndex((other) => other.idDrink === drink.idDrink) === index
  );
}

// The "margarita" search returns fewer than 10, so top it up
async function getDefaultDrinks() {
  const margaritas = await fetchDrinks("search.php?s=margarita");
  const extra = margaritas.length < 10 ? await fetchDrinks("search.php?f=m") : [];
  return removeDuplicates([...margaritas, ...extra]).slice(0, 10);
}

// An empty search browses several letters, giving enough drinks for 2+ pages
async function getAllDrinks() {
  const lists = await Promise.all(
    ["a", "b", "c", "m"].map((letter) => fetchDrinks("search.php?f=" + letter))
  );
  return removeDuplicates(lists.flat());
}

// Run one of the loaders and handle spinner, errors and results
async function loadDrinks(loader) {
  const searchNumber = ++latestSearch;
  drinks = [];
  currentPage = 1;
  showDrinks();
  el("message").classList.add("d-none");
  el("resultCount").textContent = "";
  el("spinner").classList.remove("d-none");
  el("searchBtn").disabled = true;

  try {
    const result = await loader();
    if (searchNumber !== latestSearch) return;
    drinks = result;
    el("resultCount").textContent = `${drinks.length} drinks found`;
    if (drinks.length === 0) showMessage("No Drinks Found! Try another name.");
    showDrinks();
  } catch (error) {
    if (searchNumber !== latestSearch) return;
    console.error(error);
    showMessage("Couldn’t load drinks. Check your internet connection, then search again.");
  }

  el("spinner").classList.add("d-none");
  el("searchBtn").disabled = false;
}

function searchDrinks() {
  const name = el("searchInput").value.trim();
  if (name === "") {
    loadDrinks(getAllDrinks);
  } else {
    loadDrinks(() => fetchDrinks("search.php?s=" + encodeURIComponent(name)));
  }
}

function showMessage(text) {
  el("message").textContent = text;
  el("message").classList.remove("d-none");
}

// ---------- Cards and pagination ----------
function createCard(drink) {
  const isSelected = selectedDrinks.some((item) => item.id === drink.idDrink);
  const instructions = (drink.strInstructions || "No instructions").slice(0, 15) + "...";

  return `
    <div class="col-sm-6 col-xl-4">
      <article class="card drink-card h-100">
        <img src="${escapeHTML(drink.strDrinkThumb)}" class="card-img-top" alt="${escapeHTML(drink.strDrink)}" loading="lazy">
        <div class="card-body d-flex flex-column">
          <h3 class="h5">${escapeHTML(drink.strDrink)}</h3>
          <p class="mb-1"><strong>Category:</strong> ${escapeHTML(drink.strCategory)}</p>
          <p class="text-secondary">${escapeHTML(instructions)}</p>
          <div class="d-grid gap-2 mt-auto">
            <button class="btn ${isSelected ? "btn-success" : "btn-brand"}" data-action="add" data-id="${drink.idDrink}" ${isSelected ? "disabled" : ""}>
              ${isSelected ? "Selected" : "Add to Group"}
            </button>
            <button class="btn btn-outline-dark" data-action="details" data-id="${drink.idDrink}">Details</button>
          </div>
        </div>
      </article>
    </div>`;
}

function showDrinks() {
  const totalPages = Math.ceil(drinks.length / PER_PAGE);
  const start = (currentPage - 1) * PER_PAGE;
  const pageDrinks = drinks.slice(start, start + PER_PAGE);

  el("drinkList").innerHTML = pageDrinks.map(createCard).join("");
  el("pagination").classList.toggle("d-none", totalPages === 0);
  el("pageInfo").textContent = `Page ${currentPage} of ${totalPages}`;
  el("prevBtn").disabled = currentPage === 1;
  el("nextBtn").disabled = currentPage >= totalPages;
}

function changePage(step) {
  currentPage += step;
  showDrinks();
  el("drinks").scrollIntoView();
}

// ---------- Selected group ----------
function addToGroup(id) {
  if (selectedDrinks.some((item) => item.id === id)) return; // no duplicates

  if (selectedDrinks.length >= MAX_SELECTED) {
    alert("You can select maximum 7 drinks!");
    return;
  }

  const drink = drinks.find((item) => item.idDrink === id);
  selectedDrinks.push({ id: id, name: drink.strDrink });
  updateGroup();
}

function removeFromGroup(id) {
  selectedDrinks = selectedDrinks.filter((item) => item.id !== id);
  updateGroup();
}

// Redraw the panel and the cards from the selectedDrinks array
function updateGroup() {
  el("selectedList").innerHTML = selectedDrinks.map((item) => `
    <li class="list-group-item d-flex align-items-center gap-2">
      <span class="me-auto">${escapeHTML(item.name)}</span>
      <button class="btn btn-sm btn-outline-danger" data-id="${item.id}">Remove</button>
    </li>`).join("");

  el("selectedCount").textContent = `${selectedDrinks.length}/${MAX_SELECTED}`;
  // Show the "No drinks yet" message only while the group is empty
  el("emptyGroup").hidden = selectedDrinks.length > 0;
  el("clearBtn").disabled = selectedDrinks.length === 0;
  showDrinks();
}

// ---------- Details modal ----------
async function showDetails(id) {
  const requestNumber = ++latestDetails;
  el("modalTitle").textContent = "Drink details";
  el("modalBody").innerHTML = '<div class="text-center py-5"><div class="spinner-border" role="status"></div></div>';
  bootstrap.Modal.getOrCreateInstance(el("detailsModal")).show();

  try {
    const result = await fetchDrinks("lookup.php?i=" + id);
    if (requestNumber !== latestDetails) return;
    const drink = result[0];
    if (!drink) throw new Error("Drink not found");

    // The API stores ingredients in strIngredient1 ... strIngredient15
    let ingredients = "";
    for (let i = 1; i <= 15; i++) {
      const name = drink["strIngredient" + i];
      const measure = drink["strMeasure" + i];
      if (name) {
        ingredients += `<li>${escapeHTML(name)}: ${escapeHTML(measure || "to taste")}</li>`;
      }
    }

    el("modalTitle").textContent = drink.strDrink;
    el("modalBody").innerHTML = `
      <div class="row g-3">
        <div class="col-md-5">
          <img src="${escapeHTML(drink.strDrinkThumb)}" class="img-fluid" alt="${escapeHTML(drink.strDrink)}">
        </div>
        <div class="col-md-7">
          <p><strong>Category:</strong> ${escapeHTML(drink.strCategory)}<br>
             <strong>Type:</strong> ${escapeHTML(drink.strAlcoholic)}<br>
             <strong>Glass:</strong> ${escapeHTML(drink.strGlass)}</p>
          <h3 class="h5">Ingredients and measurements</h3>
          <ul>${ingredients}</ul>
        </div>
        <div class="col-12">
          <h3 class="h5">Instructions</h3>
          <p>${escapeHTML(drink.strInstructions)}</p>
        </div>
      </div>`;
  } catch (error) {
    if (requestNumber !== latestDetails) return;
    console.error(error);
    el("modalBody").innerHTML = '<div class="alert alert-danger">Couldn’t load the details. Close this window and try again.</div>';
  }
}

// ---------- Events ----------
el("searchBtn").addEventListener("click", searchDrinks);
el("searchInput").addEventListener("keydown", (event) => {
  if (event.key === "Enter") searchDrinks();
});
el("prevBtn").addEventListener("click", () => changePage(-1));
el("nextBtn").addEventListener("click", () => changePage(1));

// One listener handles the buttons on every card
el("drinkList").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.action === "add") addToGroup(button.dataset.id);
  if (button.dataset.action === "details") showDetails(button.dataset.id);
});

el("selectedList").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button) removeFromGroup(button.dataset.id);
});

el("clearBtn").addEventListener("click", () => {
  selectedDrinks = [];
  updateGroup();
});

loadDrinks(getDefaultDrinks);
