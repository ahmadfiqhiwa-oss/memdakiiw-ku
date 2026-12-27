const DB_NAME = "mendakiiwKuDB";
const DB_VERSION = 1;

const DEFAULT_CATEGORIES = [
  "Peralatan Jalan",
  "Pakaian",
  "Alas Kaki",
  "Peralatan Camp",
  "Peralatan Tidur",
  "Makan & Masak",
  "Logistik",
  "MCK & Perawatan Diri",
  "P3K & Kesehatan",
  "Survival & Repair",
  "Navigasi",
  "Peralatan Technical",
  "Elektronik & Wadah"
];

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      const categories = db.createObjectStore(
        "categories",
        { keyPath: "id", autoIncrement: true }
      );

      db.createObjectStore(
        "gear",
        { keyPath: "id", autoIncrement: true }
      );

      DEFAULT_CATEGORIES.forEach((name) => {
        categories.add({
          name,
          type: "standard",
          locked: true
        });
      });
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getCategories() {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction("categories", "readonly");
    const request = transaction.objectStore("categories").getAll();

    request.onsuccess = () => {
      resolve(request.result);
      db.close();
    };

    request.onerror = () => {
      reject(request.error);
      db.close();
    };
  });
}

console.log("Database mendakiiw ku siap digunakan.");
async function loadGearCategories() {
  const select = document.getElementById("gearCategory");
  const categories = await getCategories();

  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category.name;
    option.textContent = category.name;
    select.appendChild(option);
  });
}

async function saveGear() {
  const name = document.getElementById("gearName").value.trim();
  const category = document.getElementById("gearCategory").value;
  const brand = document.getElementById("gearBrand").value.trim();
  const weight = Number(document.getElementById("gearWeight").value);
  const stock = Number(document.getElementById("gearStock").value);

  const color = document.getElementById("gearColor").value.trim();
  const unit = document.getElementById("gearUnit").value;
  const condition = document.getElementById("gearCondition").value;
  const notes = document.getElementById("gearNotes").value.trim();

  if (
    !name ||
    !category ||
    document.getElementById("gearWeight").value === "" ||
    !Number.isFinite(weight) ||
    weight < 0 ||
    !Number.isInteger(stock) ||
    stock < 1
  ) {
    alert("Lengkapi data dengan benar.");
    return;
  }

  const db = await openDatabase();
  const transaction = db.transaction("gear", "readwrite");

  transaction.objectStore("gear").add({
    name,
    category,
    brand,
    weight,
    stock,
    color,
    unit,
    condition,
    notes,
    createdAt: new Date().toISOString()
  });

  transaction.oncomplete = () => {
    db.close();

    [
      "gearName",
      "gearBrand",
      "gearWeight",
      "gearColor",
      "gearNotes"
    ].forEach(id => {
      document.getElementById(id).value = "";
    });

    document.getElementById("gearStock").value = "1";

    loadGearList();
    alert("Perlengkapan berhasil disimpan!");
  };

  transaction.onerror = () => {
    db.close();
    alert("Gagal menyimpan perlengkapan.");
  };
}
async function loadGearList() {
async function loadGearList() {
  const db = await openDatabase();

  const transaction = db.transaction("gear", "readonly");
  const request = transaction.objectStore("gear").getAll();

  request.onsuccess = () => {
    const container = document.getElementById("gearList");
    container.replaceChildren();

    if (request.result.length === 0) {
      container.textContent = "Belum ada perlengkapan.";
    }

    request.result.forEach((item) => {
      const card = document.createElement("div");
      card.className = "feature";

      const title = document.createElement("h3");
      title.textContent = item.name;

      const detail = document.createElement("p");
      detail.textContent = [
        `Kategori: ${item.category}`,
        `Brand: ${item.brand || "-"}`,
        `Warna: ${item.color || "-"}`,
        `Berat: ${item.weight} gram`,
        `Stok: ${item.stock} ${item.unit || "Pcs"}`,
        `Kondisi: ${item.condition || "-"}`,
        `Catatan: ${item.notes || "-"}`
      ].join(" | ");

      card.append(title, detail);
      container.appendChild(card);
    });

    db.close();
  };
}

document.getElementById("saveGear").addEventListener("click", saveGear);

loadGearCategories();
loadGearList();
