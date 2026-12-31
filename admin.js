const SUPABASE_URL = "https://bwkohmeobwplthvjihtd.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_MfylsjMrOCQIK2fGwmPEdg_gXB-zhRo";

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

document.addEventListener("DOMContentLoaded", async () => {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session) {
    showPanel();
  }
});

// Autenticación de Administrador
document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;
  const errorMsg = document.getElementById("login-error");

  const { error } = await supabaseClient.auth.signInWithPassword({ email, password });

  if (error) {
    errorMsg.textContent = "Error: Credenciales incorrectas.";
  } else {
    errorMsg.textContent = "";
    showPanel();
  }
});

function switchTab(tabId) {
  // Oculta todas las pestañas de contenido
  document.querySelectorAll(".tab-content").forEach(el => el.classList.add("hidden"));
  // Quita la clase activa de todos los botones
  document.querySelectorAll(".tab-btn").forEach(el => el.classList.remove("active"));
  
  // Muestra la pestaña seleccionada si existe
  const targetTab = document.getElementById(tabId);
  if (targetTab) {
    targetTab.classList.remove("hidden");
  } else {
    console.warn(`No se encontró la pestaña con ID: ${tabId}`);
  }

  if (event && event.currentTarget) {
    event.currentTarget.classList.add("active");
  }
}

async function showPanel() {
  document.getElementById("login-section").classList.add("hidden");
  document.getElementById("admin-panel").classList.remove("hidden");
  await loadAdminProducts();
  await loadAdminBlog();
}

async function uploadImageToStorage(fileInput) {
  const file = fileInput.files[0];
  if (!file) return null;

  const fileExt = file.name.split('.').pop();
  const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;

  const { error: uploadError } = await supabaseClient
    .storage
    .from('productos')
    .upload(fileName, file);

  if (uploadError) {
    throw new Error("Error al subir imagen: " + uploadError.message);
  }

  const { data: publicUrlData } = supabaseClient
    .storage
    .from('productos')
    .getPublicUrl(fileName);

  return publicUrlData.publicUrl;
}

let mostrarTodosLosProductosAdmin = false; // Estado para el botón Ver más
let todosLosProductosAdmin = [];

async function loadAdminProducts() {
  const tbody = document.getElementById("product-list");
  if (!tbody) return;

  try {
    const { data: productos, error } = await supabaseClient
      .from("productos")
      .select("*")
      .order("id", { ascending: false });

    if (error) {
      console.error("Error al cargar productos en admin:", error);
      return;
    }

    todosLosProductosAdmin = productos || [];

    if (todosLosProductosAdmin.length === 0) {
      tbody.innerHTML = "<tr><td colspan='7' style='text-align:center;'>No hay productos registrados.</td></tr>";
      actualizarBotonVerMasAdmin(0);
      return;
    }

    filtrarInventarioAdmin();
  } catch (err) {
    console.error("Excepción al cargar inventario:", err);
  }
}

// Función auxiliar para crear o actualizar el botón "Ver más" debajo de la tabla
function actualizarBotonVerMasAdmin(totalProductos) {
  let contenedorBtn = document.getElementById("contenedor-ver-mas-admin");
  
  if (!contenedorBtn) {
    contenedorBtn = document.createElement("div");
    contenedorBtn.id = "contenedor-ver-mas-admin";
    contenedorBtn.style.cssText = "text-align: center; margin-top: 15px;";
    
    // Insertar el contenedor justo después de la tabla de productos
    const tabla = document.querySelector("#productos-tab .item-list-table");
    if (tabla && tabla.parentNode) {
      tabla.parentNode.insertBefore(contenedorBtn, tabla.nextSibling);
    }
  }

 if (totalProductos > 3) {
    contenedorBtn.style.display = "block";
    contenedorBtn.innerHTML = `
      <button onclick="toggleVerMasAdmin()" style="background: #e84393; color: white; border: none; padding: 8px 20px; border-radius: 20px; cursor: pointer; font-weight: bold; font-size: 0.9rem; box-shadow: 0 2px 5px rgba(0,0,0,0.1);">
        ${mostrarTodosLosProductosAdmin ? "Ver menos" : "Ver más"}
      </button>
    `;
  } else {
    contenedorBtn.style.display = "none";
  }
}

// Función que alterna entre ver solo 3 o ver todo el inventario
function toggleVerMasAdmin() {
  mostrarTodosLosProductosAdmin = !mostrarTodosLosProductosAdmin;
  loadAdminProducts();
}

async function openEditModal(producto) {
  if (!producto) {
    alert("No se pudieron cargar los datos del producto.");
    return;
  }

  // Si 'producto' es solo un ID (número), lo buscamos en la base de datos
  let p = producto;
  if (typeof producto !== 'object') {
    const { data, error } = await supabaseClient.from("productos").select("*").eq("id", producto).single();
    if (data) p = data;
  }

 // Rellenar los campos de forma segura
  document.getElementById("edit-p-id").value = p.id || "";
  document.getElementById("edit-p-nombre").value = p.nombre || p.titulo || "";
  document.getElementById("edit-p-descripcion").value = p.descripcion || p.detalles || "";
  document.getElementById("edit-p-precio").value = p.precio || p.price || "";

  const categoriaProd = p.categoria || "paseo y transporte";
  document.getElementById("edit-p-categoria").value = categoriaProd;
  poblarSelectSubcategoria(
    document.getElementById("edit-p-subcategoria"),
    categoriaProd,
    p.subcategoria || ""
  );

  document.getElementById("edit-p-destino").value = p.destino || p.destino_especial || "catalogo";
  document.getElementById("edit-p-imagen-actual").value = p.imagen_url || p.imagen || "";
  const galeriaExistente = Array.isArray(p.imagenes_colores) && p.imagenes_colores.length
      ? p.imagenes_colores
      : (p.imagen_url ? [{ url: p.imagen_url, color: "Estándar", orden: 1 }] : []);

  document.getElementById("edit-p-imagenes-colores-actual").value = JSON.stringify(galeriaExistente);
  renderSlotsGaleriaAdmin("edit-p-galeria-slots", galeriaExistente);
  
  // Mostrar el modal
  const modal = document.getElementById("edit-modal");
  if (modal) {
    modal.classList.remove("hidden");
    modal.style.display = "flex";
  }
}

function closeEditModal() {
  const modal = document.getElementById("edit-modal");
  modal.classList.add("hidden");
  modal.style.display = "none";
  document.getElementById("edit-p-galeria-slots").innerHTML = "";
  document.getElementById("edit-p-imagenes-colores-actual").value = "";
}

document.getElementById("edit-product-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const updateBtn = document.getElementById("btn-update-prod");
  updateBtn.disabled = true;
  updateBtn.textContent = "Guardando cambios...";

const id = document.getElementById("edit-p-id").value;
  const imagenActual = document.getElementById("edit-p-imagen-actual").value;
  const videoUrl = document.getElementById("edit-p-video-url")?.value.trim() || null;

  try {
    const imagenesColores = await construirImagenesColoresDesdeContenedor("edit-p-galeria-slots");
    const imagenUrl = imagenesColores[0]?.url || imagenActual || "";

    const productoActualizado = {
      nombre: document.getElementById("edit-p-nombre").value,
      descripcion: document.getElementById("edit-p-descripcion").value,
      precio: parseFloat(document.getElementById("edit-p-precio").value),
      categoria: document.getElementById("edit-p-categoria").value,
      subcategoria: document.getElementById("edit-p-subcategoria")?.value || null,
      destino: document.getElementById("edit-p-destino").value,
      imagen_url: imagenUrl,
      imagenes_colores: imagenesColores,
      video_url: videoUrl
    };

      console.log("Enviando a Supabase:", {
        id,
        subcategoria: productoActualizado.subcategoria
      });

      const { data, error } = await supabaseClient
        .from("productos")
        .update(productoActualizado)
        .eq("id", id)
        .select();

      console.log("Respuesta de Supabase:", { data, error });

   if (error) {
      alert("Error al actualizar: " + error.message);
    } else {
      closeEditModal();
      await loadAdminProducts();
    }
  } catch (err) {
    console.error("Error al actualizar:", err);
  } finally {
    updateBtn.disabled = false;
    updateBtn.textContent = "Actualizar";
  }
});

async function deleteProduct(id) {
  if (!confirm("¿Seguro que deseas eliminar este producto?")) return;

  const { error } = await supabaseClient.from("productos").delete().eq("id", id);
  if (error) {
    alert("Error al eliminar el producto: " + error.message);
  } else {
    loadAdminProducts();
  }
}

// ------------------- GESTIÓN DEL BLOG -------------------

document.addEventListener("DOMContentLoaded", () => {
  loadAdminBlog();

  const blogForm = document.getElementById("blog-form");
  if (blogForm) {
    blogForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const msg = document.getElementById("blog-msg");
      if (msg) {
        msg.style.color = "blue";
        msg.textContent = "Procesando artículo...";
      }

      try {
        const fileInput = document.getElementById("b-imagen-file");
        let imagenUrlFinal = "";

        if (fileInput && fileInput.files && fileInput.files[0]) {
          const file = fileInput.files[0];
          const fileExt = file.name.split('.').pop();
          const fileName = `blog_${Date.now()}.${fileExt}`;

          const { error: uploadError } = await supabaseClient.storage
            .from('productos') 
            .upload(fileName, file);

          if (uploadError) {
            alert("Error al subir la imagen: " + uploadError.message);
            return;
          }

          const { data: publicUrlData } = supabaseClient.storage
            .from('productos')
            .getPublicUrl(fileName);

          imagenUrlFinal = publicUrlData.publicUrl;
        }

        const nuevoArticulo = {
          titulo: document.getElementById("b-titulo").value,
          categoria: document.getElementById("b-categoria").value,
          resumen: document.getElementById("b-resumen").value,
          contenido: document.getElementById("b-contenido").value,
          imagen_url: imagenUrlFinal 
        };

        const { error } = await supabaseClient.from("blog").insert([nuevoArticulo]);

        if (error) {
          alert("Error al guardar en la base de datos: " + error.message);
        } else {
          if (msg) {
            msg.style.color = "green";
            msg.textContent = "¡Artículo publicado con éxito!";
          }
          blogForm.reset();
          loadAdminBlog();
        }
      } catch (err) {
        alert("Ocurrió un error inesperado: " + err.message);
      }
    });
  }

  const editBlogForm = document.getElementById("edit-blog-form");
  if (editBlogForm) {
    editBlogForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const updateBtn = editBlogForm.querySelector("button[type='submit']");
      updateBtn.disabled = true;
      updateBtn.textContent = "Actualizando...";

      const id = document.getElementById("edit-b-id").value;
      const imagenActual = document.getElementById("edit-b-imagen-actual").value;
      const fileInput = document.getElementById("edit-b-imagen-file");

      try {
        let imagenUrlFinal = imagenActual;

        if (fileInput && fileInput.files && fileInput.files[0]) {
          const file = fileInput.files[0];
          const fileExt = file.name.split('.').pop();
          const fileName = `blog_${Date.now()}.${fileExt}`;
          
          const { error: uploadError } = await supabaseClient.storage
            .from('productos')
            .upload(fileName, file);

          if (uploadError) {
            alert("Error al subir la nueva imagen: " + uploadError.message);
            updateBtn.disabled = false;
            updateBtn.textContent = "Actualizar Artículo";
            return;
          }

          const { data: publicUrlData } = supabaseClient.storage
            .from('productos')
            .getPublicUrl(fileName);

          imagenUrlFinal = publicUrlData.publicUrl;
        }

        const articuloActualizado = {
          titulo: document.getElementById("edit-b-titulo").value,
          categoria: document.getElementById("edit-b-categoria").value,
          resumen: document.getElementById("edit-b-resumen").value,
          contenido: document.getElementById("edit-b-contenido").value,
          imagen_url: imagenUrlFinal
        };

        const { error } = await supabaseClient
          .from("blog")
          .update(articuloActualizado)
          .eq("id", id);

        if (error) {
          alert("Error al actualizar el artículo: " + error.message);
        } else {
          closeEditBlogModal();
          loadAdminBlog();
        }
      } catch (err) {
        alert("Error inesperado: " + err.message);
      } finally {
        updateBtn.disabled = false;
        updateBtn.textContent = "Actualizar Artículo";
      }
    });
  }
});

let mostrarTodosLosBlogsAdmin = false; // Estado para alternar el botón Ver más en el panel de admin

async function loadAdminBlog() {
  const listEl = document.getElementById("blog-list");
  if (!listEl) return;

  const { data: articulos, error } = await supabaseClient.from("blog").select("*").order("id", { ascending: false });

  if (error) return console.error(error);

  if (!articulos || articulos.length === 0) {
    listEl.innerHTML = "<tr><td colspan='4' style='text-align:center;'>No hay artículos registrados.</td></tr>";
    return;
  }

  // Filtrar para mostrar solo los 3 primeros o todos según el estado del botón
  const articulosAMostrar = mostrarTodosLosBlogsAdmin ? articulos : articulos.slice(0, 3);

  listEl.innerHTML = "";
  articulosAMostrar.forEach(a => {
    const tr = document.createElement("tr");
    const imgMini = a.imagen_url || a.imagen;
    const tdImg = imgMini ? `<img src="${imgMini}" alt="Miniatura" style="width: 40px; height: 40px; object-fit: cover; border-radius: 4px;" onerror="this.src='logo.PNG';">` : 'Sin foto';
    
    const aJson = JSON.stringify(a).replace(/'/g, "&apos;").replace(/"/g, "&quot;");

    // Respetamos estrictamente el orden de los <th>: Imagen | Título | Categoría | Acción
    tr.innerHTML = `
      <td style="text-align: center;">${tdImg}</td>
      <td><strong>${a.titulo || ''}</strong></td>
      <td><span style="background: #fff0f5; color: #e84393; padding: 3px 8px; border-radius: 4px; font-size: 0.8rem; font-weight: bold;">${a.categoria || 'General'}</span></td>
      <td>
        <button class="edit-btn" onclick='openEditBlogModal(${aJson})'>Editar</button>
        <button class="delete-btn" onclick="deleteBlogArticle(${a.id})">Eliminar</button>
      </td>
    `;
    listEl.appendChild(tr);
  });

  // Gestionar el botón "Ver más" debajo de la tabla del blog
  actualizarBotonVerMasAdminBlog(articulos.length);
}

// Función para crear o actualizar el botón "Ver más" en la tabla del blog admin
function actualizarBotonVerMasAdminBlog(totalArticulos) {
  let contenedorBtn = document.getElementById("contenedor-ver-mas-admin-blog");
  
  if (!contenedorBtn) {
    contenedorBtn = document.createElement("div");
    contenedorBtn.id = "contenedor-ver-mas-admin-blog";
    contenedorBtn.style.cssText = "text-align: center; margin-top: 15px;";
    
    // Insertar el contenedor justo después de la tabla
    const tabla = document.querySelector("#blog-list").closest("table");
    if (tabla && tabla.parentNode) {
      tabla.parentNode.insertBefore(contenedorBtn, tabla.nextSibling);
    }
  }

  if (totalArticulos > 3) {
    contenedorBtn.style.display = "block";
    contenedorBtn.innerHTML = `
      <button onclick="toggleVerMasAdminBlog()" style="background: #e84393; color: white; border: none; padding: 8px 20px; border-radius: 20px; cursor: pointer; font-weight: bold; font-size: 0.9rem; box-shadow: 0 2px 5px rgba(0,0,0,0.1);">
        ${mostrarTodosLosBlogsAdmin ? "Ver menos" : "Ver más"}
      </button>
    `;
  } else {
    contenedorBtn.style.display = "none";
  }
}

// Función que alterna entre ver solo 3 o ver todos los artículos en admin
function toggleVerMasAdminBlog() {
  mostrarTodosLosBlogsAdmin = !mostrarTodosLosBlogsAdmin;
  loadAdminBlog();
}

function openEditBlogModal(articulo) {
  document.getElementById("edit-b-id").value = articulo.id;
  document.getElementById("edit-b-titulo").value = articulo.titulo;
  document.getElementById("edit-b-categoria").value = articulo.categoria;
  document.getElementById("edit-b-resumen").value = articulo.resumen || "";
  document.getElementById("edit-b-contenido").value = articulo.contenido || "";
  document.getElementById("edit-b-imagen-actual").value = articulo.imagen_url || articulo.imagen || "";

  document.getElementById("edit-blog-modal").classList.remove("hidden");
}

function closeEditBlogModal() {
  document.getElementById("edit-blog-modal").classList.add("hidden");
  document.getElementById("edit-b-imagen-file").value = "";
}

async function deleteBlogArticle(id) {
  if (!confirm("¿Seguro que deseas eliminar este artículo?")) return;

  const { error } = await supabaseClient.from("blog").delete().eq("id", id);
  if (error) {
    alert("Error al eliminar el artículo: " + error.message);
  } else {
    loadAdminBlog();
  }
}

async function logout() {
  await supabaseClient.auth.signOut();
  location.reload();
}

function normalizarAdmin(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function obtenerTextoColumnaAdmin(prod, columna) {
  switch (columna) {
    case "nombre":
      return prod.nombre || "";
    case "precio":
      return prod.precio != null ? String(prod.precio) : "";
    case "categoria":
      return prod.categoria || "";
    case "subcategoria":
      return prod.subcategoria || "";
    case "destino":
      return prod.destino || "catalogo";
    case "todas":
    default:
      return [
        prod.nombre || "",
        prod.precio != null ? String(prod.precio) : "",
        prod.categoria || "",
        prod.subcategoria || "",
        prod.destino || "catalogo"
      ].join(" ");
  }
}

function renderizarFilasInventarioAdmin(lista) {
  const tbody = document.getElementById("product-list");
  if (!tbody) return;

  if (!lista || lista.length === 0) {
    tbody.innerHTML = "<tr><td colspan='7' style='text-align:center;'>No se encontraron productos con ese filtro.</td></tr>";
    return;
  }

  tbody.innerHTML = lista.map(prod => {
    const img = prod.imagen_url || prod.imagen || 'logo.PNG';
    const precio = parseFloat(prod.precio || 0).toFixed(2);
    const subcatTexto = prod.subcategoria
      ? `<span style="background: #f0f4ff; color: #3b5bdb; padding: 3px 8px; border-radius: 4px; font-size: 0.8rem; font-weight: 600;">${prod.subcategoria}</span>`
      : `<span style="color: #999; font-size: 0.8rem;">—</span>`;

    return `
      <tr>
        <td style="text-align: center;"><img src="${img}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 4px;" onerror="this.src='logo.PNG';"></td>
        <td><strong>${prod.nombre || ''}</strong></td>
        <td>$${precio}</td>
        <td><span style="background: #fff0f5; color: #e84393; padding: 3px 8px; border-radius: 4px; font-size: 0.8rem; font-weight: bold;">${prod.categoria || 'General'}</span></td>
        <td>${subcatTexto}</td>
        <td><span style="background: #edf2f7; color: #4a5568; padding: 3px 8px; border-radius: 4px; font-size: 0.8rem;">${prod.destino || 'catalogo'}</span></td>
        <td>
          <button class="edit-btn" onclick="openEditModal(${prod.id})">Editar</button>
          <button class="delete-btn" onclick="deleteProduct(${prod.id})">Eliminar</button>
        </td>
      </tr>
    `;
  }).join('');
}

function filtrarInventarioAdmin() {
  const textoBusqueda = normalizarAdmin(
    document.getElementById("buscador-inventario")?.value || ""
  );
  const columnaSeleccionada =
    document.getElementById("filtro-columna-inventario")?.value || "todas";

  const hayFiltroActivo = textoBusqueda.length > 0;

  const filtrados = todosLosProductosAdmin.filter(prod => {
    if (!hayFiltroActivo) return true;
    const valorColumna = normalizarAdmin(obtenerTextoColumnaAdmin(prod, columnaSeleccionada));
    return valorColumna.includes(textoBusqueda);
  });

  // Si hay búsqueda activa, mostramos todos los resultados que coincidan; si no, respetamos el botón "Ver más"
  const productosAMostrar = hayFiltroActivo || mostrarTodosLosProductosAdmin
    ? filtrados
    : filtrados.slice(0, 3);

  renderizarFilasInventarioAdmin(productosAMostrar);

  // Si está filtrando, ocultamos el botón "Ver más" para no confundir con el límite de 3
  const contenedorBtn = document.getElementById("contenedor-ver-mas-admin");
  if (hayFiltroActivo && contenedorBtn) {
    contenedorBtn.style.display = "none";
  } else {
    actualizarBotonVerMasAdmin(filtrados.length);
  }
}

// ------------------- EXPORTAR MENSAJES A CSV CON FILTRO DE FECHAS -------------------
async function exportarMensajesCSV() {
  const fechaDesde = document.getElementById('filtro-fecha-desde').value;
  const fechaHasta = document.getElementById('filtro-fecha-hasta').value;

  // Consulta a Supabase en la tabla 'clientes' ordenada por fecha
  let query = supabaseClient.from('clientes').select('*').order('created_at', { ascending: false });

  if (fechaDesde) {
    query = query.gte('created_at', fechaDesde + 'T00:00:00');
  }
  if (fechaHasta) {
    query = query.lte('created_at', fechaHasta + 'T23:59:59');
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error al obtener registros:', error);
    alert('Hubo un error al consultar los registros en la base de datos.');
    return;
  }

  if (!data || data.length === 0) {
    alert('No se encontraron registros en el rango de fechas seleccionado.');
    return;
  }

  // Encabezados en el orden exacto pedido: Nombre, Teléfono, Email, Ciudad, Detalle de Pedido, Fecha
  let csvContent = 'data:text/csv;charset=utf-8,\uFEFF'; 
  csvContent += 'Nombre,Teléfono,Email,Ciudad,Detalle de Pedido,Fecha\n';

  data.forEach(item => {
    const nombre = (item.nombre || item.remitente || 'Cliente').replace(/"/g, '""');
    const telefono = (item.telefono || '').replace(/"/g, '""');
    const email = (item.email || '').replace(/"/g, '""');
    const ciudad = (item.ciudad || '').replace(/"/g, '""');
    const pedido = (item.pedido_detalle || '').replace(/"/g, '""').replace(/\n/g, ' ');
    const fecha = item.created_at ? new Date(item.created_at).toLocaleString() : '';

    csvContent += `"${nombre}","${telefono}","${email}","${ciudad}","${pedido}","${fecha}"\n`;
  });

  // Generar y activar la descarga del archivo CSV
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `reporte_pedidos_${fechaDesde || 'inicio'}_al_${fechaHasta || 'hoy'}.csv`);
  document.body.appendChild(link);
  
  link.click();
  document.body.removeChild(link);
}

// ------------------- CREAR NUEVO PRODUCTO -------------------
document.addEventListener("DOMContentLoaded", () => {
  const productForm = document.getElementById("product-form"); // Asegúrate de que este sea el id de tu formulario de nuevo producto
  renderSlotsGaleriaAdmin("p-galeria-slots", []);

  if (productForm) {
    productForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const saveBtn = productForm.querySelector("button[type='submit']") || document.getElementById("btn-save-prod");
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = "Guardando producto...";
      }

      try {
        const imagenesColores = await construirImagenesColoresDesdeContenedor("p-galeria-slots");
        if (!imagenesColores.length) {
          if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = "Guardar Producto";
          }
          alert("Sube al menos 1 imagen para el producto.");
          return;
        }

        const imagenUrlFinal = imagenesColores[0].url;
        const videoUrl = document.getElementById("p-video-url")?.value.trim() || null;
        const subEl = document.getElementById("p-subcategoria");

        const nuevoProducto = {
          nombre: document.getElementById("p-nombre").value,
          descripcion: document.getElementById("p-descripcion").value,
          precio: parseFloat(document.getElementById("p-precio").value),
          categoria: document.getElementById("p-categoria").value,
          subcategoria: subEl && subEl.value ? subEl.value : null,
          destino: document.getElementById("p-destino").value,
          imagen_url: imagenUrlFinal,
          imagenes_colores: imagenesColores,
          video_url: videoUrl
        };

        const { error } = await supabaseClient.from("productos").insert([nuevoProducto]);

        if (error) {
          alert("Error al guardar el producto: " + error.message);
        } else {
          alert("¡Producto guardado con éxito!");
          productForm.reset();
          renderSlotsGaleriaAdmin("p-galeria-slots", []);
          poblarSelectSubcategoria(document.getElementById("p-subcategoria"), "");
          loadAdminProducts(); // Recarga la tabla de administración automáticamente
        }
      } catch (err) {
        alert("Error inesperado: " + err.message);
      } finally {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = "Guardar Producto";
        }
      }
    });
  }
});

// ------------------- SUBCATEGORÍAS DINÁMICAS (CREAR / EDITAR PRODUCTO) -------------------
const SUBCATEGORIAS_POR_CATEGORIA = {
  'paseo y transporte': [
    'Carros Eléctricos',
    'Motos Eléctricas',
    'Correpasillos',
    'Coches',
    'Triciclos'
  ],
  'dormitorio y descanso': [
    'Corral - Colecho',
    'Mecedoras',
    'Accesorios de cuna'
  ],
  'alimentacion y lactancia': [
    'Sillas de comer',
    'Platos y vasos',
    'Extractores de leche',
    'Esterilizadores',
    'Biberones',
    'Accesorios de lactancia',
  ],
  'juguetes y estimulacion': [
    'Columpios 3en1',
    'Corral de Juegos',
    'Andadores',
    'Gym',
    'Caminadores',
    'Flotadores',
    'Juguetes',
    'Mordedores'
  ],
  'higiene y cuidado del bebe': [
    'Bañeras',
    'Bacenillas',
    'Urinarios',
    'Accesorios de baño',
    'Cuidado del bebé'
  ],
  'ropa y moda': [
    'Moda',
    'Trajes de personajes'
  ],
  'seguridad para el bebé': [
    'Barandas',
    'Canguros',
    'Puerta de seguridad',
    'Seguridad del bebé'
  ]
};

function poblarSelectSubcategoria(selectSubEl, categoriaValor, subcategoriaActual = '') {
  if (!selectSubEl) return;
  selectSubEl.innerHTML = '';

  if (!categoriaValor) {
    selectSubEl.disabled = true;
    selectSubEl.innerHTML = '<option value="">Selecciona primero una categoría</option>';
    return;
  }

  const lista = SUBCATEGORIAS_POR_CATEGORIA[categoriaValor] || [];

  if (lista.length === 0) {
    selectSubEl.disabled = true;
    selectSubEl.innerHTML = '<option value="">Sin subcategorías disponibles</option>';
    return;
  }

  selectSubEl.disabled = false;
  selectSubEl.innerHTML = '<option value="">Selecciona una subcategoría (opcional)</option>';

  lista.forEach((sub) => {
    const opt = document.createElement('option');
    opt.value = sub;
    opt.textContent = sub;
    if (subcategoriaActual && subcategoriaActual === sub) {
      opt.selected = true;
    }
    selectSubEl.appendChild(opt);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const catCrear = document.getElementById("p-categoria");
  const subCrear = document.getElementById("p-subcategoria");

  if (catCrear && subCrear) {
    catCrear.addEventListener("change", (e) => {
      poblarSelectSubcategoria(subCrear, e.target.value);
    });
  }

  const catEditar = document.getElementById("edit-p-categoria");
  const subEditar = document.getElementById("edit-p-subcategoria");

  if (catEditar && subEditar) {
    catEditar.addEventListener("change", (e) => {
      poblarSelectSubcategoria(subEditar, e.target.value);
    });
  }
});

const MAX_IMAGENES_PRODUCTO = 6;
const BUCKET_PRODUCTOS = "productos"; // Cambia al nombre exacto de tu bucket si es distinto

function renderSlotsGaleriaAdmin(contenedorId, itemsExistentes = []) {
  const cont = document.getElementById(contenedorId);
  if (!cont) return;

  cont.innerHTML = Array.from({ length: MAX_IMAGENES_PRODUCTO }, (_, idx) => {
    const actual = itemsExistentes[idx] || {};
    const urlActual = actual.url || "";
    const colorActual = actual.color || "";

    return `
      <div class="slot-foto-color" data-slot-index="${idx}" data-url-actual="${urlActual}"
           style="border: 1px solid #ddd; border-radius: 6px; padding: 0.6rem; background: #fafafa; display: flex; flex-direction: column; gap: 0.4rem;">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <strong style="font-size: 0.85rem;">Foto ${idx + 1}${idx === 0 ? " (Portada)" : ""}</strong>
          ${urlActual ? `<button type="button" class="btn-quitar-slot" style="background:#e74c3c;color:#fff;border:none;border-radius:4px;padding:2px 6px;font-size:0.75rem;cursor:pointer;">Quitar</button>` : ""}
        </div>

        <img class="preview-slot-img" src="${urlActual}" alt="Vista previa ${idx + 1}"
             style="width: 100%; height: 90px; object-fit: cover; border-radius: 4px; background: #eee; ${urlActual ? "" : "display:none;"}">

        <input type="file" class="input-slot-file" accept="image/*" style="font-size: 0.8rem;">

        <div style="display: flex; gap: 0.4rem; align-items: center;">
          <input type="text" class="input-slot-color-texto" value="${colorActual}" placeholder="Color (ej. Rosado, Celeste)"
                 style="flex: 1; padding: 0.45rem; border: 1px solid #ccc; border-radius: 4px; font-size: 0.85rem;">
          <input type="color" class="input-slot-color-picker" value="#e84393" title="Referencia visual"
                 style="width: 34px; height: 32px; border: none; background: transparent; cursor: pointer;">
        </div>
      </div>
    `;
  }).join("");

  cont.querySelectorAll(".slot-foto-color").forEach((slot) => {
    const fileInput = slot.querySelector(".input-slot-file");
    const preview = slot.querySelector(".preview-slot-img");
    const textoColor = slot.querySelector(".input-slot-color-texto");
    const picker = slot.querySelector(".input-slot-color-picker");
    const btnQuitar = slot.querySelector(".btn-quitar-slot");

    picker.addEventListener("input", () => {
      if (!textoColor.value.trim()) textoColor.value = picker.value;
    });

    fileInput.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      preview.src = URL.createObjectURL(file);
      preview.style.display = "block";
    });

    if (btnQuitar) {
      btnQuitar.addEventListener("click", () => {
        slot.dataset.urlActual = "";
        fileInput.value = "";
        preview.src = "";
        preview.style.display = "none";
      });
    }
  });
}

async function subirArchivoProducto(file, idx) {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const ruta = `productos/${Date.now()}-${idx + 1}-${Math.random().toString(36).slice(2, 7)}.${ext}`;

  const { error } = await supabaseClient.storage
    .from(BUCKET_PRODUCTOS)
    .upload(ruta, file, { cacheControl: "3600", upsert: false });

  if (error) throw error;

  const { data } = supabaseClient.storage.from(BUCKET_PRODUCTOS).getPublicUrl(ruta);
  return data.publicUrl;
}

async function construirImagenesColoresDesdeContenedor(contenedorId) {
  const cont = document.getElementById(contenedorId);
  if (!cont) return [];

  const slots = [...cont.querySelectorAll(".slot-foto-color")];
  const resultado = [];

  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    const file = slot.querySelector(".input-slot-file")?.files?.[0] || null;
    const color = (slot.querySelector(".input-slot-color-texto")?.value || "").trim();

    const colorPicker =
      slot.querySelector(".input-slot-color-hex") ||
      slot.querySelector('input[type="color"]');
    const hex = (colorPicker?.value || slot.dataset.hex || "#e84393").trim();

    let url = (slot.dataset.urlActual || "").trim();
    if (!url || url.startsWith("blob:") || url.startsWith("data:")) {
      const imgSrc = (slot.querySelector("img")?.getAttribute("src") || "").trim();
      if (imgSrc && !imgSrc.startsWith("blob:") && !imgSrc.startsWith("data:")) {
        url = imgSrc;
      } else {
        url = "";
      }
    }

    if (file) {
      const subida = await subirArchivoProducto(file, i);
      if (subida) {
        url = subida;
        slot.dataset.urlActual = subida;
      }
    }

 if (url) {
      slot.dataset.hex = hex;
      resultado.push({ url, color, hex });
    }
  }

  return resultado;
}