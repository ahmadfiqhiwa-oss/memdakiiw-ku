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

// SAPAAN PENGGUNA
const userNameInput = document.getElementById("userName");
const saveUserNameButton = document.getElementById("saveUserName");
const welcomeGreeting = document.getElementById("welcomeGreeting");
const nameEditor = document.getElementById("nameEditor");
const editUserNameButton = document.getElementById("editUserName");

function loadUserName() {
  const savedName = localStorage.getItem("mendakiiwUserName");

  if (savedName) {
    welcomeGreeting.textContent = `Hai, ${savedName}! 👋`;
    nameEditor.style.display = "none";
    editUserNameButton.style.display = "inline-block";
  } else {
    nameEditor.style.display = "block";
    editUserNameButton.style.display = "none";
  }
}

editUserNameButton.addEventListener("click", () => {
  nameEditor.style.display = "block";
  userNameInput.focus();
});

saveUserNameButton.addEventListener("click", () => {
  const name = userNameInput.value.trim();

  if (!name) {
    alert("Silakan masukkan nama terlebih dahulu.");
    return;
  }

  localStorage.setItem("mendakiiwUserName", name);
  welcomeGreeting.textContent = `Hai, ${name}! 👋`;

  nameEditor.style.display = "none";
  editUserNameButton.style.display = "inline-block";

  alert("Nama berhasil disimpan!");
});

loadUserName();


// CHECKLIST PERLENGKAPAN
const checklistStorageKey = "mendakiiwChecklist";

function getChecklistData() {
  return JSON.parse(
    localStorage.getItem(checklistStorageKey) || "{}"
  );
}

function saveChecklistData(data) {
  localStorage.setItem(
    checklistStorageKey,
    JSON.stringify(data)
  );
}


async function loadChecklist() {
  const db = await openDatabase();

  const gear = await new Promise((resolve, reject) => {
    const transaction = db.transaction("gear", "readonly");
    const request = transaction.objectStore("gear").getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  db.close();

  const list = document.getElementById("checklistList");
  const saved = getChecklistData();

  if (gear.length === 0) {
    list.textContent = "Belum ada perlengkapan di inventaris.";
    document.getElementById("totalCarriedWeight").textContent =
      "Total: 0 gram";
    return;
  }

  const groups = {};

  gear.forEach(item => {
    const category = item.category || "Tanpa Kategori";

    if (!groups[category]) {
      groups[category] = [];
    }

    groups[category].push(item);
  });

  list.innerHTML = Object.entries(groups).map(([category, items], index) => {
    const selectedCount = items.filter(item =>
  saved[String(item.id)]?.selected
).length;

const categoryWeight = items.reduce((sum, item) => {
  const data = saved[String(item.id)];
  const qty = Number(data?.qty) || 0;
  const stock = Number(item.stock) || 0;

  if (data?.selected && qty > 0 && qty <= stock) {
    return sum + (Number(item.weight) || 0) * qty;
  }

  return sum;
}, 0);

    const safeCategory = String(category).replace(/[&<>"']/g, c =>
      ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])
    );

    const itemHTML = items.map(item => {
      const id = String(item.id);
      const data = saved[id] || {};
      const name = String(item.name || "").replace(/[&<>"']/g, c =>
        ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])
      );

      return `
        <div class="feature" style="margin:10px 0;">
          <label>
            <input type="checkbox"
              class="checkGear"
              data-id="${id}"
              ${data.selected ? "checked" : ""}>
            <strong>${name}</strong>
          </label>

          <label>Jumlah dibawa</label>
          <input type="number"
            class="checkQty"
            data-id="${id}"
            min="1"
            max="${Number(item.stock) || 1}"
            value="${data.qty || ""}"
            placeholder="Masukkan jumlah"
            ${data.selected ? "" : "disabled"}>

          <label>Lokasi barang</label>
          <select class="checkLocation"
            data-id="${id}"
            ${data.selected ? "" : "disabled"}>
            <option value="Ransel" ${data.location === "Ransel" ? "selected" : ""}>Beban Ransel</option>
            <option value="Dipakai" ${data.location === "Dipakai" ? "selected" : ""}>Dipakai di Badan</option>
            <option value="Dititip" ${data.location === "Dititip" ? "selected" : ""}>Dititip</option>
          </select>

          <p class="checkWarning" data-id="${id}" style="color:red;"></p>
        </div>
      `;
    }).join("");

    return `
  <details data-category="${safeCategory}" ${index === 0 ? "open" : ""} style="margin-bottom:14px;">
        <summary style="font-weight:bold; padding:12px; cursor:pointer;">
          ${safeCategory} (${selectedCount}/${items.length} dipilih)
<br>
<small style="font-weight:normal; color:#666;">
  Berat: ${categoryWeight.toLocaleString("id-ID")} gram
</small>
        </summary>
        <div style="padding:8px;">
          ${itemHTML}
        </div>
      </details>
    `;
  }).join("");

  updateChecklistWeight(gear);
}


function updateChecklistWeight(gear) {
  const saved = getChecklistData();
  let total = 0;
  const categoryTotals = {};

  gear.forEach(item => {
    const category = item.category || "Tanpa Kategori";

    if (!categoryTotals[category]) {
      categoryTotals[category] = 0;
    }

    const data = saved[String(item.id)];

    if (data && data.selected) {
      const qty = Number(data.qty) || 0;
      const stock = Number(item.stock) || 0;
      const weight = Number(item.weight) || 0;

      if (qty > 0 && qty <= stock) {
        const itemWeight = weight * qty;
        total += itemWeight;
        categoryTotals[category] += itemWeight;
      }

      const warning = document.querySelector(
        `.checkWarning[data-id="${item.id}"]`
      );

      if (warning) {
        warning.textContent =
          stock > 1 && !data.qty
            ? "⚠️ Jumlah barang yang dibawa belum diisi."
            : qty > stock
              ? "⚠️ Jumlah bawaan melebihi stok."
              : "";
      }
    }
  });

  const summary = document.getElementById("categoryWeightSummary");

  summary.innerHTML = Object.entries(categoryTotals)
    .map(([category, weight]) => `
      <p>
        <strong>${category}:</strong>
        ${weight.toLocaleString("id-ID")} gram
      </p>
    `)
    .join("");

  if (!Object.keys(categoryTotals).length) {
    summary.textContent = "Belum ada perlengkapan yang dipilih.";
  }

  document.getElementById("totalCarriedWeight").textContent =
    `Total seluruh bawaan: ${total.toLocaleString("id-ID")} gram`;
}

document.getElementById("checklistList")
  .addEventListener("change", async event => {
    const id = event.target.dataset.id;
    if (!id) return;

    const saved = getChecklistData();

    if (!saved[id]) saved[id] = {};

    if (event.target.classList.contains("checkGear")) {
      saved[id].selected = event.target.checked;
      if (event.target.checked && !saved[id].location) {
        saved[id].location = "Ransel";
      }
      const controls = document.querySelectorAll(
        `[data-id="${id}"].checkQty, [data-id="${id}"].checkLocation`
      );
      controls.forEach(control => {
        control.disabled = !event.target.checked;
      });
    }

    if (event.target.classList.contains("checkLocation")) {
      saved[id].location = event.target.value;
    }

    if (event.target.classList.contains("checkQty")) {
      saved[id].qty = event.target.value;
    }

    const openCategory = document.querySelector(
  "#checklistList details[open]"
)?.dataset.category;

saveChecklistData(saved);
await refreshChecklist();

const categories = document.querySelectorAll(
  "#checklistList details"
);

if (openCategory) {
  categories.forEach(category => {
    category.open = category.dataset.category === openCategory;
  });
}
  });

document.getElementById("checklistList")
  .addEventListener("input", async event => {
    if (!event.target.classList.contains("checkQty")) return;

    const id = event.target.dataset.id;
    const saved = getChecklistData();

    if (!saved[id]) saved[id] = {};
    saved[id].qty = event.target.value;

    saveChecklistData(saved);

    const db = await openDatabase();
    const gear = await new Promise((resolve, reject) => {
      const request = db.transaction("gear", "readonly")
        .objectStore("gear").getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();

    updateChecklistWeight(gear);
  });

async function refreshChecklist() {
  await loadChecklist();
}

loadChecklist();

function showPage(pageId) {
  const pages = document.querySelectorAll(".page");

  pages.forEach(page => {
    page.style.display = "none";
  });

  const selectedPage = document.getElementById(pageId);

  if (selectedPage) {
    selectedPage.style.display = "block";
  }
}
showPage("homePage");
