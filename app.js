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
// BACKUP DATA
async function backupData() {
  const db = await openDatabase();

  const transaction = db.transaction(
    ["categories", "gear"],
    "readonly"
  );

  const categoriesRequest =
    transaction.objectStore("categories").getAll();

  const gearRequest =
    transaction.objectStore("gear").getAll();

  transaction.oncomplete = () => {
    const backup = {
      app: "mendakiiw ku",
      version: 1,
      date: new Date().toISOString(),
      categories: categoriesRequest.result,
      gear: gearRequest.result
    };

    const blob = new Blob(
      [JSON.stringify(backup, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "backup-mendakiiw-ku.json";
    link.click();

    URL.revokeObjectURL(url);
    db.close();

    alert("Backup berhasil dibuat!");
  };
}

// RESTORE DATA
async function restoreData() {
  const fileInput = document.getElementById("restoreFile");
  const file = fileInput.files[0];

  if (!file) {
    alert("Pilih file backup terlebih dahulu.");
    return;
  }

  try {
    const backup = JSON.parse(await file.text());

    if (
      backup.app !== "mendakiiw ku" ||
      backup.version !== 1 ||
      !Array.isArray(backup.categories) ||
      !Array.isArray(backup.gear)
    ) {
      throw new Error("Format backup tidak valid.");
    }

    if (!confirm(
      "Restore akan mengganti seluruh data inventaris dan kategori saat ini. Lanjutkan?"
    )) return;

    const db = await openDatabase();

    const transaction = db.transaction(
      ["categories", "gear"],
      "readwrite"
    );

    const categories = transaction.objectStore("categories");
    const gear = transaction.objectStore("gear");

    categories.clear();
    gear.clear();

    backup.categories.forEach(item => categories.put(item));
    backup.gear.forEach(item => gear.put(item));

    transaction.oncomplete = async () => {
      db.close();
      fileInput.value = "";

      await loadGearCategories();
      await loadGearList();

      alert("Restore berhasil!");
    };

    transaction.onerror = () => {
      db.close();
      alert("Restore gagal.");
    };

  } catch (error) {
    alert("File backup tidak valid atau tidak dapat dibaca.");
  }
}

// AKTIFKAN TOMBOL
document.getElementById("backupData")
  .addEventListener("click", backupData);

document.getElementById("restoreData")
  .addEventListener("click", restoreData);

// SAPAAN PENGGUNA
const userNameInput = document.getElementById("userName");
const saveUserNameButton = document.getElementById("saveUserName");
const welcomeGreeting = document.getElementById("welcomeGreeting");

function loadUserName() {
  const savedName = localStorage.getItem("mendakiiwUserName");

  if (savedName) {
    userNameInput.value = savedName;
    welcomeGreeting.textContent = `Hai, ${savedName}! 👋`;
  }
}

saveUserNameButton.addEventListener("click", () => {
  const name = userNameInput.value.trim();

  if (!name) {
    alert("Silakan masukkan nama terlebih dahulu.");
    return;
  }

  localStorage.setItem("mendakiiwUserName", name);
  welcomeGreeting.textContent = `Hai, ${name}! 👋`;

  alert("Nama berhasil disimpan!");
});

loadUserName();

