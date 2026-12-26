const SUPABASE_URL = "https://bwkohmeobwplthvjihtd.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_MfylsjMrOCQIK2fGwmPEdg_gXB-zhRo";

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let productoActual = null;
function convertirAEmbedDetalle(url) {
  try {
    const parsed = new URL(String(url).trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;

    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host.includes("youtube.com") && parsed.searchParams.get("v")) {
      return { tipo: "iframe", src: `https://www.youtube.com/embed/${encodeURIComponent(parsed.searchParams.get("v"))}` };
    }
    if (host.includes("youtube.com") && (parsed.pathname.startsWith("/shorts/") || parsed.pathname.startsWith("/embed/"))) {
      const id = parsed.pathname.split("/").filter(Boolean).pop();
      return { tipo: "iframe", src: `https://www.youtube.com/embed/${encodeURIComponent(id)}` };
    }
    if (host === "youtu.be") {
      const id = parsed.pathname.replace("/", "").trim();
      if (id) return { tipo: "iframe", src: `https://www.youtube.com/embed/${encodeURIComponent(id)}` };
    }
    if (host.includes("tiktok.com")) {
      const match = parsed.pathname.match(/\/video\/(\d+)/);
      if (match && match[1]) return { tipo: "iframe", src: `https://www.tiktok.com/embed/v2/${match[1]}` };
    }
    if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(parsed.pathname)) {
      return { tipo: "video", src: parsed.href };
    }
    return { tipo: "externo", src: parsed.href };
  } catch {
    return null;
  }
}
document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const productoId = params.get("id");

  const loadingEl = document.getElementById("loading-detalle");
  const detalleContainer = document.getElementById("detalle-container");

  if (!productoId) {
    loadingEl.innerHTML = "<p style='color: red;'>No se especificó un producto válido.</p>";
    return;
  }

  try {
    const { data: producto, error } = await supabaseClient
      .from("productos")
      .select("*")
      .eq("id", productoId)
      .single();

    if (error || !producto) {
      loadingEl.innerHTML = "<p style='color: red;'>El producto no existe o fue eliminado.</p>";
      return;
    }

    productoActual = producto;

    // --- 📍 ACTUALIZACIÓN DINÁMICA DE METAETIQUETAS OPEN GRAPH ---
    const imgUrl = producto.imagen_url || producto.imagen || "https://bebe-en-camino.vercel.app/logo.png";
    const precioFormateado = parseFloat(producto.precio).toFixed(2);

    document.title = `${producto.nombre} - Bebé en Camino`;

    const metaTitle = document.getElementById("meta-title");
    const metaDesc = document.getElementById("meta-desc");
    const metaImage = document.getElementById("meta-image");
    const metaUrl = document.getElementById("meta-url");

    if (metaTitle) metaTitle.setAttribute("content", `${producto.nombre} - Bebé en Camino`);
    if (metaDesc) metaDesc.setAttribute("content", `¡Mira este producto! ${producto.nombre} a solo $${precioFormateado} en Bebé en camino.`);
    if (metaImage) metaImage.setAttribute("content", imgUrl);
    if (metaUrl) metaUrl.setAttribute("content", window.location.href);
    // ------------------------------------------------------------------

    document.getElementById("det-imagen").src = imgUrl;
    configurarVisorImagen();
    document.getElementById("det-nombre").textContent = producto.nombre;
    document.getElementById("det-precio").textContent = `$${precioFormateado}`;
    document.getElementById("det-categoria").textContent = producto.categoria || "General";
    document.getElementById("det-descripcion").textContent = producto.descripcion || "Sin descripción detallada.";

    const btnAgregar = document.getElementById("det-btn-agregar");
    btnAgregar.onclick = () => {
      const inputCant = document.getElementById("input-det-cantidad");
      const cantidad = parseInt(inputCant ? inputCant.value : 1) || 1;
      agregarAlCarritoDesdeDetalle(producto, cantidad);
    };

    loadingEl.style.display = "none";
    detalleContainer.classList.remove("hidden");
const videoUrl = (producto?.video_url || producto?.video || producto?.url_video || "").trim();
      const videoWrap = document.getElementById("det-video-wrap");
      const videoCont = document.getElementById("det-video-contenedor");

      if (videoWrap && videoCont) {
        const info = videoUrl ? convertirAEmbedDetalle(videoUrl) : null;
        if (info && info.tipo === "iframe") {
          videoCont.innerHTML = `<iframe src="${info.src}" style="width:100%;height:100%;border:0;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
          videoWrap.classList.remove("hidden");
        } else if (info && info.tipo === "video") {
          videoCont.innerHTML = `<video src="${info.src}" controls playsinline style="width:100%;height:100%;object-fit:contain;"></video>`;
          videoWrap.classList.remove("hidden");
        } else if (info) {
          videoCont.innerHTML = `<div style="height:100%;display:flex;align-items:center;justify-content:center;padding:16px;"><a href="${info.src}" target="_blank" rel="noopener noreferrer" style="background:#e84393;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">Ver video en nueva pestaña</a></div>`;
          videoWrap.classList.remove("hidden");
        } else {
          videoCont.innerHTML = "";
          videoWrap.classList.add("hidden");
        }
      }
  } catch (err) {
    console.error("Excepción al cargar detalles:", err);
    loadingEl.innerHTML = "<p style='color: red;'>Ocurrió un error al cargar la información.</p>";
  }
});

function cambiarCantidadDetalle(cambio) {
  const inputCant = document.getElementById("input-det-cantidad");
  if (!inputCant) return;
  let val = parseInt(inputCant.value) || 1;
  val += cambio;
  if (val < 1) val = 1;
  if (val > 99) val = 99;
  inputCant.value = val;
}

function agregarAlCarritoDesdeDetalle(prod, cantidad) {
  let carrito = JSON.parse(localStorage.getItem('carrito')) || [];
  
  const itemExistente = carrito.find((item) => item.id === prod.id);
  if (itemExistente) {
    itemExistente.cantidad += cantidad;
  } else {
    carrito.push({ ...prod, cantidad });
  }

  localStorage.setItem('carrito', JSON.stringify(carrito));

  mostrarNotificacionSuave(`¡Se agregaron ${cantidad} unidad(es) de "${prod.nombre}" al carrito! 🛒`);
}

function mostrarNotificacionSuave(mensaje) {
  const existingNotification = document.getElementById('toast-notificacion');
  if (existingNotification) existingNotification.remove();

  const toast = document.createElement('div');
  toast.id = 'toast-notificacion';
  toast.textContent = mensaje;
  toast.style.cssText = `
    position: fixed;
    bottom: 25px;
    right: 25px;
    background: #48bb78;
    color: white;
    padding: 12px 22px;
    border-radius: 8px;
    box-shadow: 0 4px 15px rgba(0,0,0,0.1);
    z-index: 1000;
    font-size: 0.9rem;
    font-weight: 600;
  `;

  document.body.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3000);
}

async function compartirProducto() {
  if (!productoActual) return;

  const urlProducto = window.location.href;
  const precioFormateado = parseFloat(productoActual.precio).toFixed(2);
  const textoCompartir = `¡Hola! Me interesa este producto de Bebé en Camino: *${productoActual.nombre}* a solo *$${precioFormateado}*. Aquí puedes verlo: ${urlProducto}`;
  
  const textoCodificado = encodeURIComponent(textoCompartir);
  const linkWhatsApp = `https://api.whatsapp.com/send?text=${textoCodificado}`;

  // Eliminar modal anterior si ya existía para evitar duplicados
  const modalAnterior = document.getElementById('modal-compartir-redes');
  if (modalAnterior) modalAnterior.remove();

  // Crear el contenedor del modal flotante
  const modalDiv = document.createElement('div');
  modalDiv.id = 'modal-compartir-redes';
  modalDiv.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 3000;
  `;

  // Contenido de la ventana enfocado en WhatsApp
  modalDiv.innerHTML = `
    <div style="background: white; padding: 25px; border-radius: 12px; width: 90%; max-width: 350px; text-align: center; box-shadow: 0 5px 20px rgba(0,0,0,0.2); position: relative;">
      <h3 style="margin-top: 0; margin-bottom: 10px; color: #3d2354; font-size: 1.2rem;">Compartir Producto 🛍️</h3>
      <p style="font-size: 0.85rem; color: #666; margin-bottom: 20px;">Envía los detalles de este artículo por WhatsApp:</p>
      
      <div style="display: flex; flex-direction: column; gap: 10px;">
        <!-- Botón WhatsApp -->
        <a href="${linkWhatsApp}" target="_blank" style="background: #25d366; color: white; padding: 12px 15px; border-radius: 8px; text-decoration: none; font-weight: bold; display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 1rem;">
          <i class="fa-brands fa-whatsapp" style="font-size: 1.3rem;"></i> Enviar por WhatsApp
        </a>

        <!-- Botón Copiar Enlace -->
        <button id="btn-copiar-link" style="background: #edf2f7; color: #4a5568; border: none; padding: 10px 15px; border-radius: 8px; font-weight: bold; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 0.9rem;">
          <i class="fa-solid fa-copy" style="font-size: 1.1rem;"></i> Copiar Enlace
        </button>
      </div>

      <!-- Botón Cerrar -->
      <button id="btn-cerrar-compartir" style="background: transparent; border: none; color: #a0aec0; margin-top: 15px; cursor: pointer; font-size: 0.9rem; font-weight: 600;">
        Cancelar
      </button>
    </div>
  `;

  document.body.appendChild(modalDiv);

  // Evento para el botón de copiar enlace
  document.getElementById('btn-copiar-link').onclick = async () => {
    try {
      await navigator.clipboard.writeText(urlProducto);
      modalDiv.remove();
      mostrarNotificacionSuave("¡Enlace copiado al portapapeles! 📋");
    } catch (err) {
      console.error("Error al copiar:", err);
    }
  };

  // Evento para cerrar el modal
  document.getElementById('btn-cerrar-compartir').onclick = () => {
    modalDiv.remove();
  };

  // Cerrar si hacen clic fuera de la cajita blanca
  modalDiv.onclick = (e) => {
    if (e.target === modalDiv) {
      modalDiv.remove();
    }
  };
}

// --- VISOR LIGHTBOX CON ZOOM Y ARRASTRE ---
function configurarVisorImagen() {
  const imgProducto = document.getElementById("det-imagen");
  if (!imgProducto) return;

  imgProducto.style.cursor = "zoom-in";
  imgProducto.title = "Haz clic para ampliar la imagen";

  imgProducto.addEventListener("click", () => {
    abrirLightboxProducto(imgProducto.currentSrc || imgProducto.src);
  });
}

function abrirLightboxProducto(srcImagen) {
  const visorAnterior = document.getElementById("lightbox-producto-overlay");
  if (visorAnterior) visorAnterior.remove();

  let escala = 1;
  let posX = 0;
  let posY = 0;
  let arrastrando = false;
  let inicioX = 0;
  let inicioY = 0;
  let distanciaInicialPinch = null;
  let escalaInicialPinch = 1;

  const overlay = document.createElement("div");
  overlay.id = "lightbox-producto-overlay";
  overlay.style.cssText = `
    position: fixed;
    inset: 0;
    background: rgba(18, 14, 24, 0.92);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 4000;
    touch-action: none;
    overflow: hidden;
    padding: 20px;
  `;

  overlay.innerHTML = `
    <button id="btn-cerrar-lightbox" aria-label="Cerrar visor" style="
      position: fixed;
      top: 18px;
      right: 18px;
      width: 42px;
      height: 42px;
      border-radius: 50%;
      border: none;
      background: rgba(255, 255, 255, 0.16);
      color: #ffffff;
      font-size: 1.6rem;
      line-height: 1;
      cursor: pointer;
      z-index: 4010;
    ">&times;</button>

    <div style="
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      gap: 10px;
      background: rgba(255, 255, 255, 0.14);
      padding: 8px 14px;
      border-radius: 999px;
      z-index: 4010;
    ">
      <button id="btn-zoom-menos" type="button" style="
        border: none;
        background: #ffffff;
        color: #2d1b3d;
        width: 34px;
        height: 34px;
        border-radius: 50%;
        font-weight: bold;
        font-size: 1.1rem;
        cursor: pointer;
      ">-</button>
      <button id="btn-zoom-reset" type="button" style="
        border: none;
        background: transparent;
        color: #ffffff;
        padding: 0 8px;
        font-size: 0.85rem;
        font-weight: 600;
        cursor: pointer;
      ">100%</button>
      <button id="btn-zoom-mas" type="button" style="
        border: none;
        background: #ffffff;
        color: #2d1b3d;
        width: 34px;
        height: 34px;
        border-radius: 50%;
        font-weight: bold;
        font-size: 1.1rem;
        cursor: pointer;
      ">+</button>
    </div>

    <img id="lightbox-img-zoom" src="${srcImagen}" alt="Vista ampliada del producto" style="
      max-width: 92vw;
      max-height: 82vh;
      object-fit: contain;
      border-radius: 10px;
      transform: translate3d(0px, 0px, 0) scale(1);
      transition: transform 0.12s ease-out;
      cursor: zoom-in;
      user-select: none;
      -webkit-user-drag: none;
    ">
  `;

  document.body.appendChild(overlay);

  const imgZoom = document.getElementById("lightbox-img-zoom");
  const btnReset = document.getElementById("btn-zoom-reset");

  function actualizarTransformacion(animado = true) {
    imgZoom.style.transition = animado ? "transform 0.12s ease-out" : "none";
    imgZoom.style.transform = `translate3d(${posX}px, ${posY}px, 0) scale(${escala})`;
    imgZoom.style.cursor = escala > 1 ? (arrastrando ? "grabbing" : "grab") : "zoom-in";
    if (btnReset) btnReset.textContent = `${Math.round(escala * 100)}%`;
  }

  function fijarEscala(nuevaEscala) {
    escala = Math.max(1, Math.min(4, nuevaEscala));
    if (escala === 1) {
      posX = 0;
      posY = 0;
    }
    actualizarTransformacion(true);
  }

  document.getElementById("btn-zoom-mas").onclick = (e) => {
    e.stopPropagation();
    fijarEscala(escala + 0.75);
  };

  document.getElementById("btn-zoom-menos").onclick = (e) => {
    e.stopPropagation();
    fijarEscala(escala - 0.75);
  };

  btnReset.onclick = (e) => {
    e.stopPropagation();
    fijarEscala(1);
  };

  // Doble clic o doble toque para alternar entre 1x y 2.2x
  let ultimoToque = 0;
  imgZoom.addEventListener("click", (e) => {
    e.stopPropagation();
    const ahora = Date.now();
    if (ahora - ultimoToque < 320) {
      fijarEscala(escala > 1 ? 1 : 2.2);
    }
    ultimoToque = ahora;
  });

  // Rueda del ratón en computadora
  overlay.addEventListener("wheel", (e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    fijarEscala(escala + delta);
  }, { passive: false });

  // Arrastre con mouse cuando está ampliada
  imgZoom.addEventListener("mousedown", (e) => {
    if (escala <= 1) return;
    e.preventDefault();
    arrastrando = true;
    inicioX = e.clientX - posX;
    inicioY = e.clientY - posY;
    actualizarTransformacion(false);
  });

  window.addEventListener("mousemove", manejarMouseMove);
  window.addEventListener("mouseup", manejarMouseUp);

  function manejarMouseMove(e) {
    if (!arrastrando) return;
    posX = e.clientX - inicioX;
    posY = e.clientY - inicioY;
    actualizarTransformacion(false);
  }

  function manejarMouseUp() {
    if (!arrastrando) return;
    arrastrando = false;
    actualizarTransformacion(true);
  }

  // Pellizco (pinch) y arrastre táctil en celular
  function calcularDistancia(t1, t2) {
    const dx = t1.clientX - t2.clientX;
    const dy = t1.clientY - t2.clientY;
    return Math.hypot(dx, dy);
  }

  imgZoom.addEventListener("touchstart", (e) => {
    if (e.touches.length === 2) {
      arrastrando = false;
      distanciaInicialPinch = calcularDistancia(e.touches[0], e.touches[1]);
      escalaInicialPinch = escala;
    } else if (e.touches.length === 1 && escala > 1) {
      arrastrando = true;
      inicioX = e.touches[0].clientX - posX;
      inicioY = e.touches[0].clientY - posY;
    }
  }, { passive: true });

  imgZoom.addEventListener("touchmove", (e) => {
    if (e.touches.length === 2 && distanciaInicialPinch) {
      e.preventDefault();
      const distanciaActual = calcularDistancia(e.touches[0], e.touches[1]);
      const factor = distanciaActual / distanciaInicialPinch;
      escala = Math.max(1, Math.min(4, escalaInicialPinch * factor));
      if (escala === 1) {
        posX = 0;
        posY = 0;
      }
      actualizarTransformacion(false);
    } else if (e.touches.length === 1 && arrastrando && escala > 1) {
      e.preventDefault();
      posX = e.touches[0].clientX - inicioX;
      posY = e.touches[0].clientY - inicioY;
      actualizarTransformacion(false);
    }
  }, { passive: false });

  imgZoom.addEventListener("touchend", () => {
    if (imgZoom.parentElement && document.getElementById("lightbox-img-zoom")?.touches?.length < 2) {
      distanciaInicialPinch = null;
    }
    distanciaInicialPinch = null;
    arrastrando = false;
    actualizarTransformacion(true);
  });

  function cerrarVisor() {
    window.removeEventListener("mousemove", manejarMouseMove);
    window.removeEventListener("mouseup", manejarMouseUp);
    document.removeEventListener("keydown", manejarTeclaEsc);
    overlay.remove();
  }

  function manejarTeclaEsc(e) {
    if (e.key === "Escape") cerrarVisor();
  }

  document.getElementById("btn-cerrar-lightbox").onclick = (e) => {
    e.stopPropagation();
    cerrarVisor();
  };

  overlay.onclick = (e) => {
    if (e.target === overlay) cerrarVisor();
  };

  document.addEventListener("keydown", manejarTeclaEsc);
}