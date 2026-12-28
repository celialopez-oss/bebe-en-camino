const SUPABASE_URL = "https://bwkohmeobwplthvjihtd.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_MfylsjMrOCQIK2fGwmPEdg_gXB-zhRo";
const TELEFONO_TIENDA = "593996219444"; // Número de WhatsApp

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let todosLosProductos = [];
let productosMostradosCount = 6; // Cantidad para "Nuestros Productos"
let carrito = JSON.parse(localStorage.getItem('carrito')) || [];
let currentSlide = 0;
let selectedCategory = 'todos';
let indiceSliderOfertas = 0;
let indiceSliderTemporada = 0;
let listaArticulosBlogGlobal = [];

document.addEventListener("DOMContentLoaded", () => {
  fetchProductosTienda();
  fetchBlogArticles();
  initSlider();
});

// ------------------- SLIDER PRINCIPAL -------------------
function initSlider() {
  setInterval(() => {
    currentSlide = (currentSlide + 1) % 3;
    updateSliderUI();
  }, 4000);
}

function setSlide(index) {
  currentSlide = index;
  updateSliderUI();
}

function updateSliderUI() {
  const track = document.getElementById("slider-track");
  const dots = document.querySelectorAll(".dot");
  
  if (track) {
    track.style.transform = `translateX(-${currentSlide * (100 / 3)}%)`;
  }
  
  dots.forEach((dot, index) => {
    dot.classList.toggle("active", index === currentSlide);
  });
}

// ------------------- CARGA Y FILTRADO DE PRODUCTOS -------------------
async function fetchProductosTienda() {
  try {
    const { data, error } = await supabaseClient
      .from("productos")
      .select("*")
      .order("id", { ascending: false });

    if (error) {
      console.error("Error al obtener productos:", error);
      return;
    }

    if (!data) return;

    todosLosProductos = data;
    renderizarSeccionesGenerales();
    restaurarEstadoCatalogoSiExiste();
    cargarSeccionesSidebarDirecto();

  } catch (err) {
    console.error("Excepción cargando tienda:", err);
  }
}

function renderizarSeccionesGenerales() {
  const productosBase = typeof obtenerProductosFiltrados === "function"
    ? obtenerProductosFiltrados()
    : todosLosProductos.filter(p => {
        const dest = p.destino ? p.destino.toLowerCase().trim() : "catalogo";
        return dest === "catalogo";
      });

  const loNuevoContainer = document.getElementById("lo-nuevo-grid");
  if (loNuevoContainer) {
    const productosNuevos = productosBase.slice(0, 3);
    if (productosNuevos.length === 0) {
      loNuevoContainer.innerHTML = selectedSubcategory
        ? "<p>No hay novedades disponibles en esta subcategoría.</p>"
        : "<p>No hay novedades disponibles en esta categoría.</p>";
    } else {
      loNuevoContainer.innerHTML = productosNuevos.map(prod => generarTarjetaProducto(prod)).join('');
    }
  }

  const nuestrosProductosRestantes = productosBase.slice(3);
  renderizarNuestrosProductosFiltrados(nuestrosProductosRestantes);
}

function renderizarNuestrosProductosFiltrados(listaRestantes) {
  const container = document.getElementById("nuestros-productos-grid");
  const btnVerMas = document.getElementById("btn-ver-mas");
  if (!container) return;

  const productosSlice = listaRestantes.slice(0, productosMostradosCount);

  if (productosSlice.length === 0) {
    container.innerHTML = "<p>No hay más productos disponibles en este momento.</p>";
    if (btnVerMas) btnVerMas.style.display = "none";
    return;
  }

  container.innerHTML = productosSlice.map(prod => generarTarjetaProducto(prod)).join('');

  if (btnVerMas) {
    if (productosMostradosCount >= listaRestantes.length) {
      btnVerMas.style.display = "none";
    } else {
      btnVerMas.style.display = "inline-block";
    }
  }
}

let selectedSubcategory = null;

function normalizarFiltro(valor) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

// Helper reutilizable para filtrar por categoría, subcategoría y texto
function obtenerProductosFiltrados() {
  const searchInput = document.getElementById("search-bar");
  const query = searchInput
    ? sanitizarTexto(searchInput.value).toLowerCase().trim()
    : "";

  let baseList = todosLosProductos.filter((p) => {
    const dest = p.destino ? p.destino.toLowerCase().trim() : "catalogo";
    return dest === "catalogo";
  });

  if (selectedCategory && normalizarFiltro(selectedCategory) !== "todos") {
    baseList = baseList.filter(
      (p) => normalizarFiltro(p.categoria) === normalizarFiltro(selectedCategory)
    );
  }

  if (selectedSubcategory) {
    baseList = baseList.filter(
      (p) => normalizarFiltro(p.subcategoria) === normalizarFiltro(selectedSubcategory)
    );
  }

  if (query) {
    baseList = baseList.filter(
      (p) =>
        (p.nombre && p.nombre.toLowerCase().includes(query)) ||
        (p.descripcion && p.descripcion.toLowerCase().includes(query))
    );
  }

  return baseList;
}

function handleCategoryClick(cat, btnElement) {
  selectedSubcategory = null;
  filterByCategory(cat, btnElement);
}

// Cambiar de categoría desde la barra de herramientas
function filterByCategory(cat, btnElement) {
  selectedCategory = cat;
  selectedSubcategory = null;
  productosMostradosCount = 6;

  document.querySelectorAll(".cat-btn, .subcat-menu button").forEach((b) => b.classList.remove("active"));
  if (btnElement) btnElement.classList.add("active");

  renderizarSeccionesGenerales();
}

// Filtrar por categoría + subcategoría
function filterBySubcategory(cat, subcat, btnElement) {
  selectedCategory = cat;
  selectedSubcategory = subcat;
  productosMostradosCount = 6;

  document.querySelectorAll(".cat-btn, .subcat-menu button").forEach((b) => b.classList.remove("active"));
  if (btnElement) {
    btnElement.classList.add("active");
    const parentCatBtn = btnElement.closest(".cat-dropdown")?.querySelector(".cat-btn");
    if (parentCatBtn) parentCatBtn.classList.add("active");
  }

  const dropdown = btnElement?.closest(".cat-dropdown");
  if (dropdown) dropdown.classList.remove("open");

  renderizarSeccionesGenerales();
}

// Búsqueda en tiempo real por texto y filtros activos
function filterProducts() {
  const filtered = obtenerProductosFiltrados();

  const loNuevoContainer = document.getElementById("lo-nuevo-grid");
  if (loNuevoContainer) {
    loNuevoContainer.innerHTML =
      filtered.slice(0, 3).map((prod) => generarTarjetaProducto(prod)).join("") ||
      "<p>No se encontraron novedades.</p>";
  }

  if (typeof renderizarNuestrosProductosFiltrados === "function") {
    renderizarNuestrosProductosFiltrados(filtered.slice(3));
  }
}

function restaurarEstadoCatalogoSiExiste() {
  try {
    const guardado = sessionStorage.getItem("estadoCatalogoBebe");
    if (!guardado) return;

    const estado = JSON.parse(guardado);
    sessionStorage.removeItem("estadoCatalogoBebe");

    if (estado.mostrados && typeof productosMostradosCount !== "undefined") {
      productosMostradosCount = Math.max(productosMostradosCount, estado.mostrados);
    }

    if (estado.subcategoria && typeof filterBySubcategory === "function") {
      const btnSubcat = Array.from(document.querySelectorAll(".subcat-menu button")).find(
        (b) => b.textContent.trim().toLowerCase() === String(estado.subcategoria).toLowerCase().trim()
      );
      filterBySubcategory(estado.categoria, estado.subcategoria, btnSubcat || null);
    } else if (estado.categoria && estado.categoria !== "todos" && typeof filterByCategory === "function") {
      const btnCat = Array.from(document.querySelectorAll(".cat-btn")).find(
        (b) => b.textContent.trim().toLowerCase() === String(estado.categoria).toLowerCase().trim()
      );
      filterByCategory(estado.categoria, btnCat || null);
    } else {
      renderizarSeccionesGenerales();
    }

    if (typeof estado.scrollY === "number") {
      setTimeout(() => {
        window.scrollTo({ top: estado.scrollY, behavior: "instant" });
      }, 120);
    }
  } catch (e) {
    console.warn("No se pudo restaurar el estado del catálogo:", e);
  }
}

// Botón "Ver más" de productos
function cargarMasProductos() {
  productosMostradosCount += 6;
  renderizarSeccionesGenerales();
}

function obtenerUrlVideoProducto(prod) {
  if (!prod) return "";
  const raw =
    prod.video_url ||
    prod.video ||
    prod.url_video ||
    prod.video_link ||
    "";
  const url = String(raw).trim();
  if (!url) return "";

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "";
    }
    return parsed.href;
  } catch {
    return "";
  }
}

function convertirAEmbedVideo(url) {
  const limpia = (url || "").trim();
  if (!limpia) return { tipo: "externo", src: "" };

  try {
    const parsed = new URL(limpia);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (host.includes("youtube.com") && parsed.searchParams.get("v")) {
      const id = parsed.searchParams.get("v").trim();
      return {
        tipo: "iframe",
        src: `https://www.youtube.com/embed/${encodeURIComponent(id)}?rel=0&modestbranding=1`
      };
    }

    if (
      host.includes("youtube.com") &&
      (parsed.pathname.startsWith("/shorts/") || parsed.pathname.startsWith("/embed/"))
    ) {
      const id = parsed.pathname.split("/").filter(Boolean).pop();
      if (id) {
        return {
          tipo: "iframe",
          src: `https://www.youtube.com/embed/${encodeURIComponent(id)}?rel=0&modestbranding=1`
        };
      }
    }

    if (host === "youtu.be") {
      const id = parsed.pathname.replace(/^\/+/, "").split("/")[0]?.trim();
      if (id) {
        return {
          tipo: "iframe",
          src: `https://www.youtube.com/embed/${encodeURIComponent(id)}?rel=0&modestbranding=1`
        };
      }
    }

    if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(parsed.pathname)) {
      return { tipo: "video", src: parsed.href };
    }

    return { tipo: "externo", src: parsed.href };
  } catch (err) {
    return { tipo: "externo", src: limpia };
  }
}

function generarTarjetaProducto(prod) {
  const imagen = prod.imagen_url || prod.imagen || prod.url_imagen || "logo.PNG";
  const prodJson = JSON.stringify(prod).replace(/'/g, "&apos;").replace(/"/g, "&quot;");
  const videoUrl = obtenerUrlVideoProducto(prod);

  const botonVideoHtml = videoUrl
    ? `<button type="button" onclick="event.stopPropagation(); abrirModalVideoProducto('${encodeURIComponent(videoUrl)}', '${sanitizarTexto(prod.nombre || "Producto")}')" style="background: #fff0f5; color: #e84393; border: 1px solid #ff85a1; padding: 5px 9px; border-radius: 4px; cursor: pointer; font-size: 0.78rem; font-weight: 600;">Ver video</button>`
    : "";

  return `
    <div class="product-card" style="position: relative; cursor: pointer;">
      <div onclick="irADetalleProducto('${prod.id}')">
        <img src="${imagen}" alt="${sanitizarTexto(prod.nombre)}" onerror="this.onerror=null; this.src='logo.PNG';" style="width: 100%; height: 180px; object-fit: contain; background: #fff; padding: 6px; border-radius: 4px;">
        <h3 style="margin: 8px 0 4px; font-size: 1rem;">${sanitizarTexto(prod.nombre)}</h3>
        <div style="font-size: 0.8rem; color: #666; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${sanitizarTexto(prod.descripcion || "")}</div>
      </div>
      <div style="margin-top: 8px; display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap;">
        <p class="price" style="margin: 0; font-weight: bold; color: #e84393;">$${parseFloat(prod.precio).toFixed(2)}</p>
        <div style="display: flex; gap: 6px; align-items: center;">
          ${botonVideoHtml}
          <button type="button" onclick="event.stopPropagation(); abrirModalCantidad(${prodJson})" style="background: #ff85a1; color: white; border: none; padding: 5px 10px; border-radius: 4px; cursor: pointer; font-size: 0.8rem;">Agregar</button>
        </div>
      </div>
    </div>
  `;
}

function irADetalleProducto(id) {
  try {
    const estadoCatalogo = {
      categoria: typeof selectedCategory !== "undefined" ? selectedCategory : null,
      subcategoria: typeof selectedSubcategory !== "undefined" ? selectedSubcategory : null,
      mostrados: typeof productosMostradosCount !== "undefined" ? productosMostradosCount : 6,
      scrollY: window.scrollY || 0
    };
    sessionStorage.setItem("estadoCatalogoBebe", JSON.stringify(estadoCatalogo));
  } catch (e) {
    console.warn("No se pudo guardar el estado del catálogo:", e);
  }
  window.location.href = `producto.html?id=${id}`;
}

// 1. Cargar los artículos desde Supabase
async function fetchBlogArticles() {
  const container = document.getElementById("sidebar-blog-container");
  if (!container) return;

  try {
    const { data: articulos, error } = await supabaseClient
      .from("blog")
      .select("*")
      .order("id", { ascending: false });

    if (error) {
      console.error("Error al obtener el blog:", error);
      container.innerHTML = "<p style='font-size: 0.85rem; color: #666;'>No se pudieron cargar los artículos.</p>";
      return;
    }

    if (!articulos || articulos.length === 0) {
      container.innerHTML = "<p style='font-size: 0.85rem; color: #666;'>No hay consejos publicados.</p>";
      return;
    }

    listaArticulosBlogGlobal = articulos;
    renderizarBlogParcial(3); // Muestra solo los 3 primeros en la barra lateral

  } catch (err) {
    console.error("Error al cargar blog en tienda:", err);
  }
}

// 2. Renderizar solo los 3 primeros y activar el botón "Ver más"
function renderizarBlogParcial(limite = 3) {
  const container = document.getElementById("sidebar-blog-container");
  if (!container) return;

  const articulosSlice = listaArticulosBlogGlobal.slice(0, limite);
  container.innerHTML = "";

  articulosSlice.forEach((art) => {
    const imgArticulo = art.imagen_url || art.imagen || art.url_imagen || art.foto || 'logo.PNG';

    const imagenHtml = `
      <img src="${imgArticulo}" 
           alt="${sanitizarTexto(art.titulo)}" 
           onerror="this.onerror=null; this.src='logo.PNG';" 
           style="width: 100%; height: 120px; object-fit: cover; border-radius: 4px; margin-bottom: 6px;">
    `;

    const card = document.createElement("div");
    card.style.cssText = "background: #fff; padding: 10px; border-radius: 6px; box-shadow: 0 1px 4px rgba(0,0,0,0.05); margin-bottom: 12px; cursor: pointer; transition: transform 0.2s;";
    
    card.innerHTML = `
      ${imagenHtml}
      <span style="background: #fff0f5; color: #e84393; padding: 2px 6px; font-size: 0.7rem; border-radius: 4px; font-weight: bold; display: inline-block; margin-bottom: 4px;">${sanitizarTexto(art.categoria || 'Tips')}</span>
      <h4 style="font-size: 0.9rem; margin-bottom: 4px; color: #2f2f2f;">${sanitizarTexto(art.titulo)}</h4>
      <p style="font-size: 0.8rem; color: #666; margin-bottom: 6px;">${sanitizarTexto(art.resumen || '')}</p>
      <span style="font-size: 0.75rem; color: #fb5c74; font-weight: bold;">Leer artículo completo →</span>
    `;

    card.onclick = () => abrirModalBlog(art);
    container.appendChild(card);
  });

  const btnVerMasBlog = document.getElementById("ver-mas-blog-btn");
  if (btnVerMasBlog) {
    if (listaArticulosBlogGlobal.length > 3) {
      btnVerMasBlog.style.display = "inline-block";
      btnVerMasBlog.innerText = "Ver más artículos";
      // Al hacer clic abre el modal flotante con la lista completa
      btnVerMasBlog.onclick = () => abrirModalTodosLosBlogs();
    } else {
      btnVerMasBlog.style.display = "none";
    }
  }
}

// 3. Función del Modal Flotante con la Lista Completa de Artículos
function abrirModalTodosLosBlogs() {
  let modal = document.getElementById("modal-todos-blogs");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "modal-todos-blogs";
    modal.style.cssText = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; justify-content: center; align-items: center; z-index: 3000;";
    modal.innerHTML = `
      <div style="background: #fff; padding: 25px; border-radius: 8px; max-width: 650px; width: 90%; max-height: 85vh; overflow-y: auto; position: relative;">
        <span onclick="document.getElementById('modal-todos-blogs').style.display='none'" style="position: absolute; top: 15px; right: 20px; font-size: 24px; cursor: pointer; color: #333; font-weight: bold;">&times;</span>
        <h2 style="color: #3d2354; margin-bottom: 15px; font-size: 1.4rem;">Artículos de Interés</h2>
        <div id="lista-completa-blogs" style="display: flex; flex-direction: column; gap: 12px;"></div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  const contenedorLista = document.getElementById("lista-completa-blogs");
  contenedorLista.innerHTML = listaArticulosBlogGlobal.map(art => `
    <div onclick="document.getElementById('modal-todos-blogs').style.display='none'; abrirModalBlog(${JSON.stringify(art).replace(/'/g, "&apos;").replace(/"/g, "&quot;")})" style="display: flex; gap: 12px; background: #fff0f5; padding: 10px; border-radius: 6px; cursor: pointer; align-items: center; transition: background 0.2s;">
      <img src="${art.imagen_url || art.imagen || art.url_imagen || art.foto || 'logo.PNG'}" style="width: 60px; height: 60px; object-fit: cover; border-radius: 4px;" onerror="this.src='logo.PNG';">
      <div>
        <span style="font-size: 0.7rem; color: #e84393; font-weight: bold;">${sanitizarTexto(art.categoria || 'Tips')}</span>
        <h4 style="font-size: 0.95rem; color: #2f2f2f; margin: 2px 0;">${sanitizarTexto(art.titulo)}</h4>
        <p style="font-size: 0.8rem; color: #666; margin: 0; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden;">${sanitizarTexto(art.resumen || '')}</p>
      </div>
    </div>
  `).join('');

  modal.style.display = "flex";
}

// ------------------- CARRITO DE COMPRAS Y MODAL DE CANTIDAD -------------------
let productoParaAgregar = null;

function abrirModalCantidad(producto) {
  console.log("¡Función abrirModalCantidad ejecutada con éxito para:", producto.nombre);
  productoParaAgregar = producto;
  
  const nombreEl = document.getElementById('modal-producto-nombre');
  if (nombreEl) nombreEl.textContent = producto.nombre;
  
  const inputCantidad = document.getElementById('input-cantidad');
  if (inputCantidad) inputCantidad.value = 1;

  const modal = document.getElementById('modal-cantidad');
  if (modal) {
    modal.style.display = 'flex'; // Forzamos que se muestre correctamente
    modal.classList.remove('hidden');
  } else {
    console.error("No se encontró el elemento #modal-cantidad en el HTML.");
    alert("Atención: El HTML no tiene el contenedor del modal de cantidad.");
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const modal = document.getElementById('modal-cantidad');
  const inputCantidad = document.getElementById('input-cantidad');
  
  const btnMenos = document.getElementById('btn-menos');
  if (btnMenos) {
    btnMenos.addEventListener('click', () => {
      let cant = parseInt(inputCantidad.value) || 1;
      if (cant > 1) inputCantidad.value = cant - 1; // Corregido el error tipográfico anterior (cant1)
    });
  }

  const btnMas = document.getElementById('btn-mas');
  if (btnMas) {
    btnMas.addEventListener('click', () => {
      let cant = parseInt(inputCantidad.value) || 1;
      if (cant < 99) inputCantidad.value = cant + 1;
    });
  }

  const btnCancelarModal = document.getElementById('btn-cancelar-modal');
  if (btnCancelarModal) {
    btnCancelarModal.addEventListener('click', () => {
      if (modal) {
        modal.style.display = 'none';
        modal.classList.add('hidden');
      }
      productoParaAgregar = null;
    });
  }

  const btnAceptarModal = document.getElementById('btn-aceptar-modal');
  if (btnAceptarModal) {
    btnAceptarModal.addEventListener('click', () => {
      if (productoParaAgregar && inputCantidad) {
        const cantidad = parseInt(inputCantidad.value) || 1;
        agregarAlCarritoConfirmado(productoParaAgregar, cantidad);
      }
      if (modal) {
        modal.style.display = 'none';
        modal.classList.add('hidden');
      }
      productoParaAgregar = null;
    });
  }
});

function agregarAlCarritoConfirmado(producto, cantidad) {
  const itemExistente = carrito.find((item) => item.id === producto.id);
  if (itemExistente) {
    itemExistente.cantidad += cantidad;
  } else {
    carrito.push({ ...producto, cantidad });
  }
  updateCartUI();
}

function modificarCantidadCarrito(id, nuevaCantidad) {
  if (nuevaCantidad <= 0) {
    eliminarDelCarrito(id);
    return;
  }
  const item = carrito.find(p => p.id === id);
  if (item) {
    item.cantidad = parseInt(nuevaCantidad);
    updateCartUI();
  }
}

function eliminarDelCarrito(id) {
  carrito = carrito.filter(p => p.id !== id);
  updateCartUI();
}

function updateCartUI() {
  localStorage.setItem('carrito', JSON.stringify(carrito));

  const countEl = document.getElementById("cart-count");
  const totalEl = document.getElementById("cart-total");
  const itemsContainer = document.getElementById("cart-items");

  const totalCount = carrito.reduce((acc, item) => acc + item.cantidad, 0);
  const totalPrecio = carrito.reduce((acc, item) => acc + item.precio * item.cantidad, 0);

  if (countEl) countEl.textContent = totalCount;
  if (totalEl) totalEl.textContent = totalPrecio.toFixed(2);

  if (!itemsContainer) return;

  if (carrito.length === 0) {
    itemsContainer.innerHTML = "<p>El carrito está vacío.</p>";
    return;
  }

  itemsContainer.innerHTML = "";
  carrito.forEach((item) => {
    const div = document.createElement("div");
    div.style.display = "flex";
    div.style.justifyContent = "space-between";
    div.style.alignItems = "center";
    div.style.marginBottom = "0.5rem";
    div.style.borderBottom = "1px solid #eee";
    div.style.paddingBottom = "5px";

    div.innerHTML = `
      <div style="flex: 1;">
        <span style="font-size: 0.9rem; font-weight: 500;">${item.nombre}</span><br>
        <span style="font-size: 0.8rem; color: #666;">$${parseFloat(item.precio).toFixed(2)} c/u</span>
      </div>
      <div style="display: flex; align-items: center; gap: 5px;">
        <input type="number" value="${item.cantidad}" min="1" style="width: 45px; text-align: center;" onchange="modificarCantidadCarrito(${item.id}, this.value)">
        <button onclick="eliminarDelCarrito(${item.id})" style="background: #ff4d4d; color: white; border: none; border-radius: 4px; padding: 2px 6px; cursor: pointer; font-size: 0.8rem;">🗑️</button>
      </div>
    `;
    itemsContainer.appendChild(div);
  });
}

function toggleCart() {
  document.getElementById("cart-modal").classList.toggle("hidden");
}

async function checkout() {
  if (!carrito || carrito.length === 0) return alert("El carrito está vacío.");

  const nombreInput = document.getElementById("cli-nombre");
  const telefonoInput = document.getElementById("cli-telefono");
  const emailInput = document.getElementById("cli-email");
  const ciudadInput = document.getElementById("cli-ciudad");

  const nombre = nombreInput ? nombreInput.value.trim() : "";
  const telefono = telefonoInput ? telefonoInput.value.trim() : "";
  const email = emailInput ? emailInput.value.trim() : "";
  const ciudad = ciudadInput ? ciudadInput.value.trim() : "";

  // 1. Validar que Nombre y Teléfono no estén vacíos
  if (!nombre || !telefono) {
    return alert("Por favor, completa tu Nombre y Teléfono.");
  }

  // 2. Validación estricta de 10 dígitos para el teléfono de Ecuador
  const regexTelefono = /^[0-9]{10}$/;
  if (!regexTelefono.test(telefono)) {
    return alert('Por favor ingresa un número de celular válido de 10 dígitos.');
  }

  // 3. Validar que la CIUDAD sea obligatoria
  if (!ciudad) {
    return alert("Por favor, ingresa tu Ciudad.");
  }

  // 4. CORREO OPCIONAL: Solo se valida si el usuario escribió algo
  if (email !== "") {
    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!regexEmail.test(email)) {
      return alert("Por favor ingresa un correo electrónico válido (ejemplo: usuario@gmail.com).");
    }
  }

  // Resumen del pedido con las operaciones corregidas
  const resumenPedido = carrito.map(item => `${item.nombre} (x${item.cantidad}) - $${(item.precio * item.cantidad).toFixed(2)}`).join(" | ");

  // Obtener fecha y hora exacta de Ecuador (Guayaquil)
  const fechaEcuador = new Date().toLocaleString('sv-SE', { timeZone: 'America/Guayaquil' });

  try {
    const { error } = await supabaseClient.from("clientes").insert([{ 
      nombre, 
      telefono, 
      email,
      ciudad,
      pedido_detalle: resumenPedido
    }]);

    if (error) {
      console.error("Error al guardar en Supabase:", error);
    }
  } catch (err) {
    console.error("Error inesperado:", err);
  }

  let mensaje = "¡Hola *Bebé en camino*! \n";
  mensaje += "Tengo un nuevo pedido:\n\n";
  mensaje += `👤 *Cliente:* ${nombre}\n`;
  mensaje += `📞 *Contacto:* ${telefono}\n`;
  if (email) mensaje += `✉️ *Correo:* ${email}\n`;
  if (ciudad) mensaje += `📍 *Ciudad:* ${ciudad}\n\n`;
  mensaje += "*Detalle del pedido:*\n";

  let total = 0;
  carrito.forEach((item, index) => {
    const subtotal = item.precio * item.cantidad;
    total += subtotal;
    mensaje += `${index + 1}. *${item.nombre}* (x${item.cantidad}) - $${subtotal.toFixed(2)}\n`;
  });

  mensaje += `\n---------------------------\n`;
  mensaje += `*Total a pagar: $${total.toFixed(2)}*\n\n`;
  mensaje += "Me interesa hacer este pedido. ¿Me confirma disponiblidad?. ¡Gracias!";

  const url = `https://wa.me/${TELEFONO_TIENDA}?text=${encodeURIComponent(mensaje)}`;

  // Vaciamos el carrito y el almacenamiento local ANTES de redirigir
  carrito = [];
  localStorage.removeItem('carrito');

  if (nombreInput) nombreInput.value = "";
  if (telefonoInput) telefonoInput.value = "";
  if (emailInput) emailInput.value = "";
  if (ciudadInput) ciudadInput.value = "";

  updateCartUI();
  toggleCart();

  // Solución para iPhone y móviles: Usar location.href para forzar la apertura de WhatsApp
  window.location.href = url;
}

window.addEventListener('beforeunload', (event) => {
  if (carrito && carrito.length > 0) {
    event.preventDefault();
    event.returnValue = ''; 
  }
});

// ------------------- SLIDERS LATERALES (OFERTAS Y TEMPORADA) -------------------
async function cargarSeccionesSidebarDirecto() {
  try {
    const ofertas = todosLosProductos.filter(p => {
      const dest = p.destino ? p.destino.toLowerCase().trim() : "";
      return dest === "ofertas";
    });

    const ofertasContainer = document.getElementById("ofertas-slider");
    if (ofertasContainer) {
      if (!ofertas || ofertas.length === 0) {
        ofertasContainer.innerHTML = "<p style='font-size: 0.85rem; color: #666;'>No hay ofertas activas</p>";
      } else {
        ofertasContainer.innerHTML = ofertas.map((prod, index) => {
          const prodJson = JSON.stringify(prod).replace(/'/g, "&apos;").replace(/"/g, "&quot;");
          const imgOferta = prod.imagen_url || prod.imagen || prod.url_imagen || 'logo.PNG';
          return `
            <div class="oferta-slide" style="display: ${index === 0 ? 'block' : 'none'}; text-align: center;">
              <img src="${imgOferta}" alt="${prod.nombre}" onerror="this.onerror=null; this.src='logo.PNG';" style="width: 100%; height: 140px; object-fit: cover; border-radius: 4px;">
              <h4 style="font-size: 0.95rem; margin: 6px 0 3px; color: #2f2f2f;">${prod.nombre}</h4>
              <p style="color: #fb5c74; font-weight: bold; font-size: 0.9rem; margin-bottom: 6px;">$${parseFloat(prod.precio).toFixed(2)}</p>
              <button onclick='abrirModalCantidad(${prodJson})' style="background: #fb5c74; color: white; border: none; padding: 5px 10px; font-size: 0.8rem; border-radius: 4px; cursor: pointer; width: 100%; font-weight: bold;">¡Aprovechar Oferta!</button>
            </div>
          `;
        }).join('');

        if (ofertas.length > 1 && !window.ofertasIntervalo) {
          window.ofertasIntervalo = setInterval(() => {
            const slides = document.querySelectorAll('.oferta-slide');
            if (slides.length === 0) return;
            
            slides[indiceSliderOfertas].style.display = 'none';
            indiceSliderOfertas = (indiceSliderOfertas + 1) % slides.length;
            slides[indiceSliderOfertas].style.display = 'block';
          }, 3500);
        }
      }
    }

    const temporada = todosLosProductos.filter(p => {
      const dest = p.destino ? p.destino.toLowerCase().trim() : "";
      return dest === "temporada";
    });

    const temporadaContainer = document.getElementById("temporada-container");
    if (temporadaContainer) {
      if (!temporada || temporada.length === 0) {
        temporadaContainer.innerHTML = "<p style='font-size: 0.85rem; color: #666;'>No hay productos de temporada</p>";
      } else {
        temporadaContainer.innerHTML = temporada.map((prod, index) => {
          const prodJson = JSON.stringify(prod).replace(/'/g, "&apos;").replace(/"/g, "&quot;");
          const imgTemp = prod.imagen_url || prod.imagen || prod.url_imagen || 'logo.PNG';
          return `
            <div class="temporada-slide" style="display: ${index === 0 ? 'block' : 'none'}; text-align: center;">
              <img src="${imgTemp}" alt="${prod.nombre}" onerror="this.onerror=null; this.src='logo.PNG';" style="width: 100%; height: 140px; object-fit: cover; border-radius: 4px;">
              <h4 style="font-size: 0.95rem; margin: 6px 0 3px; color: #2f2f2f;">${prod.nombre}</h4>
              <p style="color: #19efee; filter: brightness(0.7); font-weight: bold; font-size: 0.9rem; margin-bottom: 6px;">$${parseFloat(prod.precio).toFixed(2)}</p>
              <button onclick='abrirModalCantidad(${prodJson})' style="background: #19efee; color: #2f2f2f; border: none; padding: 5px 10px; font-size: 0.8rem; border-radius: 4px; cursor: pointer; width: 100%; font-weight: bold;">Comprar</button>
            </div>
          `;
        }).join('');

        if (temporada.length > 1 && !window.temporadaIntervalo) {
          window.temporadaIntervalo = setInterval(() => {
            const slidesTemp = document.querySelectorAll('.temporada-slide');
            if (slidesTemp.length === 0) return;
            
            slidesTemp[indiceSliderTemporada].style.display = 'none';
            indiceSliderTemporada = (indiceSliderTemporada + 1) % slidesTemp.length;
            slidesTemp[indiceSliderTemporada].style.display = 'block';
          }, 4000);
        }
      }
    }

  } catch (err) {
    console.error("Error cargando secciones laterales:", err);
  }
}

// --- FUNCIÓN DE SANITIZAR TEXTO ---
function sanitizarTexto(texto) {
  if (!texto) return "";
  const mapa = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#x27;',
    '/': '&#x2F;',
  };
  const reg = /[&<>"']/g;
  return texto.replace(reg, (match) => mapa[match]);
}

// --- CARGAR CARRITO AL INICIAR LA PÁGINA ---
window.addEventListener('pageshow', (event) => {
  carrito = JSON.parse(localStorage.getItem('carrito')) || [];
  updateCartUI();
});

// Función para abrir el modal de lectura del artículo completo
function abrirModalBlog(articulo) {
  let modal = document.getElementById("modal-blog-lector");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "modal-blog-lector";
    modal.style.cssText = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; justify-content: center; align-items: center; z-index: 3000;";
    modal.innerHTML = `
      <div style="background: #fff; padding: 25px; border-radius: 8px; max-width: 600px; width: 90%; max-height: 85vh; overflow-y: auto; position: relative;">
        <span onclick="document.getElementById('modal-blog-lector').style.display='none'" style="position: absolute; top: 15px; right: 20px; font-size: 24px; cursor: pointer; color: #333; font-weight: bold;">&times;</span>
        <h2 id="lector-titulo" style="color: #3d2354; margin-bottom: 10px; font-size: 1.3rem;"></h2>
        <p id="lector-categoria" style="font-size: 0.8rem; color: #e84393; font-weight: bold; margin-bottom: 15px;"></p>
        
        <div id="lector-contenido" style="font-size: 0.95rem; color: #444; line-height: 1.6; white-space: pre-line;"></div>
        
        <div style="text-align: center; margin-top: 15px;">
          <button id="btn-ver-mas-modal" style="background: #fb5c74; color: white; border: none; padding: 6px 14px; border-radius: 20px; font-size: 0.85rem; cursor: pointer; display: none;" onclick="alternarTextoModal()">Ver más</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  document.getElementById("lector-titulo").textContent = articulo.titulo;
  document.getElementById("lector-categoria").textContent = `Categoría: ${articulo.categoria || 'General'}`;
  
  const contenidoDiv = document.getElementById("lector-contenido");
  const contenidoTexto = articulo.contenido || articulo.texto || articulo.resumen || "Contenido no disponible.";
  
  contenidoDiv.textContent = contenidoTexto;

  const btnVerMasModal = document.getElementById("btn-ver-mas-modal");
  if (contenidoTexto.length > 350) {
    contenidoDiv.style.maxHeight = "200px";
    contenidoDiv.style.overflow = "hidden";
    btnVerMasModal.style.display = "inline-block";
    btnVerMasModal.innerText = "Ver más";
  } else {
    contenidoDiv.style.maxHeight = "none";
    contenidoDiv.style.overflow = "visible";
    btnVerMasModal.style.display = "none";
  }
  
  modal.style.display = "flex";
}

// Función auxiliar para expandir o contraer el texto largo en el modal de lectura
function alternarTextoModal() {
  const contenidoDiv = document.getElementById("lector-contenido");
  const btn = document.getElementById("btn-ver-mas-modal");
  if (contenidoDiv.style.maxHeight === "200px") {
    contenidoDiv.style.maxHeight = "none";
    contenidoDiv.style.overflow = "visible";
    btn.innerText = "Ver menos";
  } else {
    contenidoDiv.style.maxHeight = "200px";
    contenidoDiv.style.overflow = "hidden";
    btn.innerText = "Ver más";
  }
}

const MENU_CATALOGO_MODAL = [
  {
    titulo: "Sobre ruedas",
    categoriaBd: "paseo y transporte",
    imagen: "img/diversion.jpeg",
    subcategorias: ["Carros Eléctricos", "Motos Eléctricas", "Correpasillos", "Coches", "Triciclos"]
  },
  {
    titulo: "Baño",
    categoriaBd: "higiene y cuidado del bebe",
    imagen: "img/baño.jpeg",
    subcategorias: ["Bañeras", "Bacenillas", "Urinarios", "Accesorios de baño"]
  },
  {
    titulo: "Entretenimiento",
    categoriaBd: "juguetes y estimulacion",
    imagen: "img/entretenimiento.jpeg",
    subcategorias: ["Columpios 3en1", "Corral de Juegos", "Andadores", "Gym", "Caminadores", "Flotadores", "Juguetes", "Mordedores"]
  },
  {
    titulo: "Descanso",
    categoriaBd: "dormitorio y descanso",
    imagen: "img/descanso.jpeg",
    subcategorias: ["Corral - Colecho", "Mecedoras", "Accesorios de cuna"]
  },
  {
    titulo: "Alimentación",
    categoriaBd: "alimentacion y lactancia",
    imagen: "img/alimento.jpeg",
    subcategorias: ["Sillas de comer", "Platos y vasos", "Biberones"]
  },
  {
    titulo: "Lactancia",
    categoriaBd: "alimentacion y lactancia",
    imagen: "img/lactancia.jpeg",
    subcategorias: ["Extractores de leche", "Esterilizadores", "Accesorios de lactancia"]
  },
  {
  titulo: "Seguridad para el bebé",
  categoriaBd: "Seguridad para el bebé",
  imagen: "img/seguridad.jpeg",
  subcategorias: ["Barandas", "Canguros", "Puerta de seguridad", "Seguridad del bebé"]
},
  {
    titulo: "Moda",
    categoriaBd: "ropa y moda",
    imagen: "img/moda.jpeg",
    subcategorias: ["Moda", "Trajes de personajes"]
  }
];

function renderizarModalCatalogo() {
  const grid = document.getElementById("catalogo-grid");
  if (!grid) return;

  const izquierda = [
  MENU_CATALOGO_MODAL[0], // Sobre ruedas
  MENU_CATALOGO_MODAL[2], // Entretenimiento
  MENU_CATALOGO_MODAL[4], // Alimentación
  MENU_CATALOGO_MODAL[7]  // Moda
].filter(Boolean);

const derecha = [
  MENU_CATALOGO_MODAL[1], // Baño
  MENU_CATALOGO_MODAL[3], // Descanso
  MENU_CATALOGO_MODAL[5], // Lactancia
  MENU_CATALOGO_MODAL[6]  // Seguridad para el bebé
].filter(Boolean);

  const renderTarjeta = (grupo) => `
    <article class="catalogo-card">
      <img
        src="${grupo.imagen}"
        alt="${grupo.titulo}"
        class="catalogo-foto"
        loading="lazy"
        decoding="async"
        onerror="this.onerror=null; this.src='logo.png';"
      >
      <div class="catalogo-caja">
        <h3>${grupo.titulo}</h3>
        <ul class="catalogo-sublista">
          ${grupo.subcategorias.map((sub) => `
            <li>
              <button
                type="button"
                onclick="seleccionarSubcategoriaCatalogo('${grupo.categoriaBd}', '${sub.replace(/'/g, "\\'")}')"
              >
                • ${sub}
              </button>
            </li>
          `).join("")}
        </ul>
      </div>
    </article>
  `;

 const renderColumna = (items) =>
    (items || []).filter(Boolean).map(renderTarjeta).join("");

  grid.innerHTML = `
    <div class="catalogo-dos-columnas">
      <div class="catalogo-col">${renderColumna(izquierda)}</div>
      <div class="catalogo-col">${renderColumna(derecha)}</div>
    </div>
  `;
}

function abrirModalCatalogo(event) {
  if (event) event.preventDefault();
  renderizarModalCatalogo();
  const modal = document.getElementById("modal-catalogo");
  if (modal) modal.classList.remove("hidden");
}

function cerrarModalCatalogo() {
  const modal = document.getElementById("modal-catalogo");
  if (modal) modal.classList.add("hidden");
}

function cerrarModalCatalogoSiFuera(event) {
  if (event.target && event.target.id === "modal-catalogo") {
    cerrarModalCatalogo();
  }
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") cerrarModalCatalogo();
});

function seleccionarSubcategoriaCatalogo(categoria, subcategoria) {
  cerrarModalCatalogo();

  const btnSubcat = Array.from(document.querySelectorAll(".subcat-menu button")).find(
    (b) => normalizarFiltro(b.textContent) === normalizarFiltro(subcategoria)
  );

  // Si ya cargaron los productos en esta página, filtra en vivo sin recargar
  if (Array.isArray(todosLosProductos) && todosLosProductos.length > 0 && typeof filterBySubcategory === "function") {
    filterBySubcategory(categoria, subcategoria, btnSubcat || null);

   const destinoScroll =
      document.getElementById("lo-nuevo-grid")?.closest("section, .section, article, div[id*='nuevo']") ||
      document.getElementById("lo-nuevo-grid")?.parentElement ||
      document.getElementById("productos");

  if (destinoScroll) {
      const header = document.querySelector("header");
      const altoHeader = header ? header.getBoundingClientRect().height : 110;
      const margenExtra = 24;
      const y = destinoScroll.getBoundingClientRect().top + window.scrollY - altoHeader - margenExtra;

      window.scrollTo({
        top: Math.max(0, y),
        behavior: "smooth"
      });
    }
    return;
  }

  // Si no hay productos cargados aún (por ejemplo, si vienes de otra página), guarda estado y redirige
  sessionStorage.setItem(
    "estadoCatalogoBebe",
    JSON.stringify({
      categoria,
      subcategoria,
      mostrados: typeof productosMostradosCount !== "undefined" ? productosMostradosCount : 6,
      scrollY: 0
    })
  );
  window.location.href = "index.html";
}

window.abrirModalCatalogo = abrirModalCatalogo;
window.cerrarModalCatalogo = cerrarModalCatalogo;
window.cerrarModalCatalogoSiFuera = cerrarModalCatalogoSiFuera;
window.seleccionarSubcategoriaCatalogo = seleccionarSubcategoriaCatalogo;

function obtenerEmbedYouTube(url) {
  if (!url) return null;
  const limpio = url.trim();

  // --- TIKTOK ---
  const matchTikTok = limpio.match(/tiktok\.com\/.*\/video\/(\d+)/i);
  if (matchTikTok && matchTikTok[1]) {
    return `https://www.tiktok.com/embed/v2/${matchTikTok[1]}`;
  }

  // --- YOUTUBE ---
  const regex = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
  const match = limpio.match(regex);
  if (match && match[1]) {
    return `https://www.youtube.com/embed/${match[1]}?rel=0&modestbranding=1`;
  }

  return null;
}

function abrirModalVideoProducto(urlCodificada, tituloProducto) {
  const url = decodeURIComponent(urlCodificada || "").trim();
  if (!url) return;

  const embedUrl = obtenerEmbedYouTube(url);
  const esTikTok = /tiktok\.com/i.test(url);

  let modal = document.getElementById("modal-video-producto");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "modal-video-producto";
    modal.style.cssText =
      "position: fixed; inset: 0; background: rgba(0,0,0,0.65); display: flex; justify-content: center; align-items: center; z-index: 9999; padding: 16px;";
    modal.innerHTML = `
      <div style="background:#fff; border-radius:10px; max-width:720px; width:100%; padding:18px; position:relative;">
        <button type="button" id="cerrar-modal-video-btn" aria-label="Cerrar video" style="position:absolute; top:10px; right:12px;">✕</button>
        <h3 id="titulo-modal-video" style="margin:0 32px 12px 0; font-size:1.05rem; color:#2f2f2f;"></h3>
        <div id="contenedor-reproductor-video" style="width:100%; aspect-ratio:16 / 9; background:#111; border-radius:8px; overflow:hidden; margin:0 auto;"></div>
        <div id="enlace-respaldo-video" style="margin-top:10px; text-align:center; font-size:0.9rem;"></div>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector("#cerrar-modal-video-btn").addEventListener("click", () => {
      modal.style.display = "none";
      modal.querySelector("#contenedor-reproductor-video").innerHTML = "";
    });
  }

  modal.querySelector("#titulo-modal-video").textContent = tituloProducto || "Video del producto";

  const contenedor = modal.querySelector("#contenedor-reproductor-video");
  const respaldo = modal.querySelector("#enlace-respaldo-video");

  if (esTikTok) {
    contenedor.style.maxWidth = "360px";
    contenedor.style.aspectRatio = "9 / 16";
  } else {
    contenedor.style.maxWidth = "100%";
    contenedor.style.aspectRatio = "16 / 9";
  }

  if (embedUrl) {
    contenedor.innerHTML = `
      <iframe
        src="${embedUrl}"
        style="width:100%; height:100%; border:0;"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowfullscreen
        loading="lazy"
        referrerpolicy="strict-origin-when-cross-origin">
      </iframe>
    `;
    respaldo.innerHTML = `<a href="${url}" target="_blank" rel="noopener noreferrer">Abrir en TikTok si no carga</a>`;
  } else {
    contenedor.innerHTML = `<p style="color:#fff; padding:16px; text-align:center;">Usa el enlace completo de TikTok (con <code>/video/ID</code>) para reproducirlo aquí.</p>`;
    respaldo.innerHTML = `<a href="${url}" target="_blank" rel="noopener noreferrer">Ver video en otra pestaña</a>`;
  }

  modal.style.display = "flex";
}

  const tituloEl = document.getElementById("titulo-modal-video");
  const contEl = document.getElementById("contenedor-reproductor-video");
  if (tituloEl) tituloEl.textContent = tituloProducto || "Video del producto";

const info = convertirAEmbedVideo(url);
  if (contEl) {
    if (info.tipo === "iframe") {
      contEl.innerHTML = `<iframe src="${info.src}" style="width: 100%; height: 100%; border: 0;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
    } else if (info.tipo === "video") {
      contEl.innerHTML = `<video src="${info.src}" controls autoplay playsinline style="width: 100%; height: 100%; object-fit: contain;"></video>`;
    } else {
      contEl.innerHTML = `
        <div style="color: #fff; text-align: center; padding: 20px;">
          <p style="margin-bottom: 12px;">Este enlace se abre mejor en una pestaña nueva.</p>
          <a href="${info.src}" target="_blank" rel="noopener noreferrer" style="background: #ff85a1; color: #fff; padding: 8px 16px; border-radius: 6px; text-decoration: none; font-weight: 600;">Abrir video</a>
        </div>
      `;
    }
  }

  modal.style.display = "flex";


function cerrarModalVideoProducto() {
  const modal = document.getElementById("modal-video-producto");
  const contEl = document.getElementById("contenedor-reproductor-video");
  if (contEl) contEl.innerHTML = "";
  if (modal) modal.style.display = "none";
}

window.abrirModalVideoProducto = abrirModalVideoProducto;
window.cerrarModalVideoProducto = cerrarModalVideoProducto;