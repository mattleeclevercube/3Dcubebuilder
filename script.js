// Register the service worker for PWA functionality
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
                            navigator.serviceWorker.register('/service-worker.js')
                            .then(registration => console.log('ServiceWorker registration successful: ', registration))
                            .catch(err => console.log('ServiceWorker registration failed: ', err));
                            });
}

// === Basic Scene Setup ===
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222222);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.z = 5;

const renderer = new THREE.WebGLRenderer({ antialias: true });
const sceneContainer = document.getElementById('scene-container');
renderer.setSize(window.innerWidth, window.innerHeight);
sceneContainer.appendChild(renderer.domElement);

// === Lighting ===
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);
const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(5, 10, 7.5);
scene.add(directionalLight);

// === Controls ===
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;

// === Cube Creation Logic ===
const cubes = []; // Array to hold all cubes

// Add a grid helper for better perspective
const gridHelper = new THREE.GridHelper(10, 10);
scene.add(gridHelper);

// === UI & State Management ===
const colorPalette = [
                      '#e6194B', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#911eb4', '#46f0f0', '#f032e6',
                      '#bcf60c', '#fabebe', '#008080', '#e6beff', '#9A6324', '#fffac8', '#800000', '#aaffc3',
                      '#808000', '#ffd8b1', '#000075', '#808080', '#ffffff', '#000000'
                      ];
let currentMode = colorPalette[0]; // Default to the first color

const paletteContainer = document.getElementById('color-palette');

// Populate the color palette UI
colorPalette.forEach(color => {
                     const swatch = document.createElement('div');
                     swatch.classList.add('color-swatch');
                     swatch.style.backgroundColor = color;
                     swatch.dataset.color = color;
                     swatch.addEventListener('click', () => {
                                             currentMode = color;
                                             updateSelectedSwatch(swatch);
                                             });
                     paletteContainer.appendChild(swatch);
                     });

// Add the delete button
const deleteBtn = document.createElement('div');
deleteBtn.classList.add('color-swatch');
deleteBtn.id = 'delete-btn';
deleteBtn.innerHTML = '&times;'; // A simple 'X'
deleteBtn.dataset.mode = 'delete';
deleteBtn.addEventListener('click', () => {
                           currentMode = 'delete';
                           updateSelectedSwatch(deleteBtn);
                           });
paletteContainer.appendChild(deleteBtn);

function updateSelectedSwatch(selected) {
    document.querySelectorAll('.color-swatch').forEach(sw => sw.classList.remove('selected'));
    selected.classList.add('selected');
}

// Set initial selection
updateSelectedSwatch(document.querySelector('.color-swatch'));

// === Raycaster for Adding & Deleting Cubes ===
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

function onMouseClick(event) {
    // Prevent clicks on UI from affecting the scene
    if (document.getElementById('ui-container').contains(event.target)) {
        return;
    }
    
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    
    const intersects = raycaster.intersectObjects(cubes);
    
    if (intersects.length > 0) {
        const intersection = intersects[0];
        const clickedObject = intersection.object;
        
        if (currentMode === 'delete') {
            // --- DELETE LOGIC ---
            // Don't delete the last cube
            if (cubes.length === 1) return;
            
            // Remove from scene and cubes array
            scene.remove(clickedObject);
            const index = cubes.indexOf(clickedObject);
            if (index > -1) {
                cubes.splice(index, 1);
            }
            // Dispose of geometry and material to free memory
            clickedObject.geometry.dispose();
            clickedObject.material.dispose();
            
        } else {
            // --- ADD LOGIC ---
            const clickedFace = intersection.face;
            const newCubeGeometry = new THREE.BoxGeometry(1, 1, 1);
            const newCubeMaterial = new THREE.MeshStandardMaterial({ color: currentMode });
            const newCube = new THREE.Mesh(newCubeGeometry, newCubeMaterial);
            
            const normal = clickedFace.normal.clone();
            newCube.position.copy(clickedObject.position).add(normal);
            
            scene.add(newCube);
            cubes.push(newCube);
        }
    }
}

window.addEventListener('click', onMouseClick);


// === Save & Load Functionality ===

const saveBtn = document.getElementById('save-btn');
const loadBtn = document.getElementById('load-btn');
const fileInput = document.getElementById('file-input');

saveBtn.addEventListener('click', saveCreation);
loadBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', loadCreation);

function saveCreation() {
    const data = cubes.map(cube => {
                           return {
                           rx: cube.position.x,
                           ry: cube.position.y,
                           rz: cube.position.z,
                           c: '#' + cube.material.color.getHexString()
                           };
                           });
    
    const jsonString = JSON.stringify(data, null, 2); // The '2' makes the file human-readable
    const blob = new Blob([jsonString], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my_creation.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function loadCreation(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        const content = e.target.result;
        try {
            const data = JSON.parse(content);
            rebuildSceneFromData(data);
        } catch (error) {
            console.error('Error parsing file:', error);
            alert('Could not load file. It might be corrupted or in the wrong format.');
        }
    };
    reader.readAsText(file);
    // Reset file input to allow loading the same file again
    fileInput.value = '';
}

function clearCubes() {
    // Iterate backwards when removing items from an array
    for (let i = cubes.length - 1; i >= 0; i--) {
        const cube = cubes[i];
        scene.remove(cube);
        cube.geometry.dispose();
        cube.material.dispose();
    }
    cubes.length = 0; // Clear the array
}

function rebuildSceneFromData(data) {
    clearCubes();
    
    if (!Array.isArray(data)) {
        console.error("Loaded data is not an array.");
        return;
    }
    
    data.forEach(item => {
                 const geometry = new THREE.BoxGeometry(1, 1, 1);
                 const material = new THREE.MeshStandardMaterial({ color: item.c });
                 const cube = new THREE.Mesh(geometry, material);
                 cube.position.set(item.rx, item.ry, item.rz);
                 
                 scene.add(cube);
                 cubes.push(cube);
                 });
}


// === Initial Setup ===
function addInitialCube() {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshStandardMaterial({ color: currentMode });
    const initialCube = new THREE.Mesh(geometry, material);
    scene.add(initialCube);
    cubes.push(initialCube);
}

addInitialCube();

// === Animation Loop ===
function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}
animate();

// === Handle Window Resize ===
window.addEventListener('resize', () => {
                        camera.aspect = window.innerWidth / window.innerHeight;
                        camera.updateProjectionMatrix();
                        renderer.setSize(window.innerWidth, window.innerHeight);
                        });
