class RoomDesigner {
    constructor() {
        this.canvas = document.getElementById('floorplanCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.placedFurnitureContainer = document.getElementById('placedFurniture');
        
        this.floorplans = [];
        this.furniture = [];
        this.currentFloorplan = null;
        this.placedFurniture = [];
        
        this.drawingMode = false;
        this.currentTool = 'room';
        this.isDrawing = false;
        this.drawStartX = 0;
        this.drawStartY = 0;
        this.tempRectangle = null;
        
        this.selectedFurniture = null;
        this.selectedColorIndex = 0;
        this.selectedShapeIndex = 0;
        this.currentFurnitureData = null;
        
        this.draggedFurniture = null;
        this.isDraggingPlaced = false;
        this.dragOffsetX = 0;
        this.dragOffsetY = 0;
        this.draggedSourceIndex = null;
        
        this.autoScaleEnabled = true;
        this.currentScaleFactor = 1.0;
        
        this.shapes = [];
        
        this.clickTimeout = null;
        this.clickDelay = 300;
        this.dragOccurred = false;
        
        this.deleteZone = null;
        this.isOverDeleteZone = false;
        
        this.pendingFurnitureData = null;
        this.pendingFurnitureX = 0;
        this.pendingFurnitureY = 0;
        
        this.view3D = {
            scene: null,
            camera: null,
            renderer: null,
            controls: null,
            isInitialized: false,
            isDragging: false,
            previousMousePosition: { x: 0, y: 0 },
            cameraDistance: 15,
            cameraRotationX: Math.PI / 4,
            cameraRotationY: Math.PI / 4
        };
        
        this.handleDragPlacedMoveBound = this.handleDragPlacedMove.bind(this);
        this.handleDragPlacedEndBound = this.handleDragPlacedEnd.bind(this);
        this.handleDragMoveBound = this.handleDragMove.bind(this);
        this.handleDragEndBound = this.handleDragEnd.bind(this);
        
        this.init();
    }

    async init() {
        await this.loadData();
        this.setupEventListeners();
        this.setupCategoryFilters();
        this.renderFurniturePanel('all');
        this.drawGrid();
        
        this.deleteZone = document.getElementById('deleteZone');
    }

    async loadData() {
        try {
            const [floorplansResponse, furnitureResponse, shapesResponse] = await Promise.all([
                fetch('/api/floorplans'),
                fetch('/api/furniture'),
                fetch('/api/shapes')
            ]);
            
            this.floorplans = await floorplansResponse.json();
            this.furniture = await furnitureResponse.json();
            this.shapes = await shapesResponse.json();
            
            this.populateFloorplanSelect();
        } catch (error) {
            console.error('Failed to load data:', error);
        }
    }

    populateFloorplanSelect() {
        const select = document.getElementById('floorplanSelect');
        select.innerHTML = '<option value="">-- 选择预设户型 --</option>';
        
        this.floorplans.forEach(plan => {
            const option = document.createElement('option');
            option.value = plan.id;
            option.textContent = `${plan.name} - ${plan.description}`;
            select.appendChild(option);
        });
    }

    setupEventListeners() {
        const select = document.getElementById('floorplanSelect');
        select.addEventListener('change', (e) => {
            if (e.target.value) {
                this.loadFloorplan(e.target.value);
                this.drawingMode = false;
                document.getElementById('drawingTools').style.display = 'none';
                document.getElementById('customModeBtn').classList.remove('active');
            }
        });

        document.getElementById('customModeBtn').addEventListener('click', () => {
            this.drawingMode = !this.drawingMode;
            const btn = document.getElementById('customModeBtn');
            const tools = document.getElementById('drawingTools');
            
            if (this.drawingMode) {
                btn.classList.add('active');
                tools.style.display = 'block';
                this.currentFloorplan = {
                    id: 'custom',
                    name: '自定义户型',
                    width: this.canvas.width,
                    height: this.canvas.height,
                    rooms: []
                };
                document.getElementById('floorplanSelect').value = '';
                this.clearCanvas();
                this.drawGrid();
            } else {
                btn.classList.remove('active');
                tools.style.display = 'none';
            }
        });

        document.getElementById('clearCanvasBtn').addEventListener('click', () => {
            this.clearCanvas();
            this.drawGrid();
            this.currentFloorplan = null;
            document.getElementById('floorplanSelect').value = '';
        });

        document.getElementById('drawRoomBtn').addEventListener('click', () => {
            this.setTool('room');
        });

        document.getElementById('drawWallBtn').addEventListener('click', () => {
            this.setTool('wall');
        });

        document.getElementById('eraserBtn').addEventListener('click', () => {
            this.setTool('eraser');
        });

        this.canvas.addEventListener('mousedown', (e) => this.handleCanvasMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleCanvasMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleCanvasMouseUp(e));
        this.canvas.addEventListener('mouseleave', (e) => this.handleCanvasMouseUp(e));

        document.getElementById('confirmColorBtn').addEventListener('click', () => {
            this.confirmFurnitureChange();
        });

        document.getElementById('cancelColorBtn').addEventListener('click', () => {
            this.hideFurnitureModal();
        });

        document.getElementById('modalCloseBtn').addEventListener('click', () => {
            this.hideFurnitureModal();
        });

        document.getElementById('autoScaleToggle').addEventListener('change', (e) => {
            this.autoScaleEnabled = e.target.checked;
        });

        document.getElementById('furnitureModal').addEventListener('click', (e) => {
            if (e.target.id === 'furnitureModal') {
                this.hideFurnitureModal();
            }
        });

        this.setupAIGenerateListeners();
        this.setup3DViewListeners();
    }

    setupAIGenerateListeners() {
        const aiGenerateBtn = document.getElementById('aiGenerateBtn');
        const aiInput = document.getElementById('aiDescriptionInput');

        if (aiGenerateBtn) {
            aiGenerateBtn.addEventListener('click', () => {
                this.generateRoomFromAI();
            });
        }

        if (aiInput) {
            aiInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.generateRoomFromAI();
                }
            });
        }
    }

    setup3DViewListeners() {
        const view3DBtn = document.getElementById('view3DBtn');
        const close3DModalBtn = document.getElementById('close3DModalBtn');
        const view3DModalClose = document.getElementById('view3DModalClose');
        const view3DModal = document.getElementById('view3DModal');

        if (view3DBtn) {
            view3DBtn.addEventListener('click', () => {
                this.show3DView();
            });
        }

        if (close3DModalBtn) {
            close3DModalBtn.addEventListener('click', () => {
                this.hide3DView();
            });
        }

        if (view3DModalClose) {
            view3DModalClose.addEventListener('click', () => {
                this.hide3DView();
            });
        }

        if (view3DModal) {
            view3DModal.addEventListener('click', (e) => {
                if (e.target.id === 'view3DModal') {
                    this.hide3DView();
                }
            });
        }

        this.setup3DControlListeners();
    }

    setup3DControlListeners() {
        const viewTopBtn = document.getElementById('viewTopBtn');
        const viewFrontBtn = document.getElementById('viewFrontBtn');
        const viewLeftBtn = document.getElementById('viewLeftBtn');
        const viewFreeBtn = document.getElementById('viewFreeBtn');
        const rotateLeftBtn = document.getElementById('rotateLeftBtn');
        const rotateRightBtn = document.getElementById('rotateRightBtn');
        const zoomInBtn = document.getElementById('zoomInBtn');
        const zoomOutBtn = document.getElementById('zoomOutBtn');
        const resetViewBtn = document.getElementById('resetViewBtn');

        if (viewTopBtn) {
            viewTopBtn.addEventListener('click', () => {
                this.set3DView('top');
            });
        }

        if (viewFrontBtn) {
            viewFrontBtn.addEventListener('click', () => {
                this.set3DView('front');
            });
        }

        if (viewLeftBtn) {
            viewLeftBtn.addEventListener('click', () => {
                this.set3DView('left');
            });
        }

        if (viewFreeBtn) {
            viewFreeBtn.addEventListener('click', () => {
                this.set3DView('free');
            });
        }

        if (rotateLeftBtn) {
            rotateLeftBtn.addEventListener('click', () => {
                this.rotate3DView('left');
            });
        }

        if (rotateRightBtn) {
            rotateRightBtn.addEventListener('click', () => {
                this.rotate3DView('right');
            });
        }

        if (zoomInBtn) {
            zoomInBtn.addEventListener('click', () => {
                this.zoom3DView('in');
            });
        }

        if (zoomOutBtn) {
            zoomOutBtn.addEventListener('click', () => {
                this.zoom3DView('out');
            });
        }

        if (resetViewBtn) {
            resetViewBtn.addEventListener('click', () => {
                this.reset3DView();
            });
        }
    }

    async generateRoomFromAI() {
        const aiInput = document.getElementById('aiDescriptionInput');
        const aiGenerateBtn = document.getElementById('aiGenerateBtn');
        const description = aiInput ? aiInput.value.trim() : '';

        if (!description) {
            alert('请输入房间描述，例如："一居室，带客厅、卧室、厨房和卫生间"');
            return;
        }

        if (aiGenerateBtn) {
            aiGenerateBtn.disabled = true;
            const btnText = aiGenerateBtn.querySelector('.btn-text');
            const btnLoading = aiGenerateBtn.querySelector('.btn-loading');
            if (btnText) btnText.style.display = 'none';
            if (btnLoading) btnLoading.style.display = 'inline';
        }

        try {
            const response = await fetch('/api/generate-room', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ description: description })
            });

            const result = await response.json();

            if (result.success) {
                this.loadAIGeneratedFloorplan(result);
            } else {
                alert('生成失败：' + (result.error || '未知错误'));
            }
        } catch (error) {
            console.error('AI生成房间出错:', error);
            alert('生成失败，请稍后重试');
        } finally {
            if (aiGenerateBtn) {
                aiGenerateBtn.disabled = false;
                const btnText = aiGenerateBtn.querySelector('.btn-text');
                const btnLoading = aiGenerateBtn.querySelector('.btn-loading');
                if (btnText) btnText.style.display = 'inline';
                if (btnLoading) btnLoading.style.display = 'none';
            }
        }
    }

    loadAIGeneratedFloorplan(result) {
        if (!result.floorplan || !result.floorplan.rooms) {
            alert('生成的户型数据无效');
            return;
        }

        this.drawingMode = false;
        document.getElementById('drawingTools').style.display = 'none';
        document.getElementById('customModeBtn').classList.remove('active');
        document.getElementById('floorplanSelect').value = '';

        this.currentFloorplan = {
            id: 'ai_generated',
            name: result.floorplan.name || 'AI生成户型',
            width: this.canvas.width,
            height: this.canvas.height,
            rooms: result.floorplan.rooms
        };

        this.placedFurniture = [];
        if (result.furniture && result.furniture.length > 0) {
            this.placedFurniture = result.furniture.map((item, index) => ({
                ...item,
                uid: item.uid || Date.now() + index
            }));
        }

        this.clearCanvas();
        this.drawGrid();
        this.redrawFloorplan();
        this.renderPlacedFurniture();

        alert('户型已成功生成！您可以继续调整家具位置。');
    }

    async show3DView() {
        if (!this.currentFloorplan || !this.currentFloorplan.rooms || this.currentFloorplan.rooms.length === 0) {
            alert('请先选择或创建一个户型');
            return;
        }

        const view3DModal = document.getElementById('view3DModal');
        const view3DLoading = document.getElementById('view3DLoading');
        const view3DCanvas = document.getElementById('view3DCanvas');

        if (view3DModal) {
            view3DModal.style.display = 'flex';
        }

        if (view3DLoading) {
            view3DLoading.style.display = 'flex';
        }
        if (view3DCanvas) {
            view3DCanvas.style.display = 'none';
        }

        try {
            const response = await fetch('/api/3d-view', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    floorplan: this.currentFloorplan,
                    furniture: this.placedFurniture
                })
            });

            const result = await response.json();

            if (result.success) {
                this.init3DScene(result);
            } else {
                alert('生成3D视图失败：' + (result.error || '未知错误'));
                this.hide3DView();
            }
        } catch (error) {
            console.error('获取3D视图数据出错:', error);
            alert('生成3D视图失败，请稍后重试');
            this.hide3DView();
        }
    }

    init3DScene(data) {
        const container = document.getElementById('view3DContainer');
        const view3DLoading = document.getElementById('view3DLoading');
        const view3DCanvas = document.getElementById('view3DCanvas');

        if (!container) return;

        const width = container.clientWidth || 600;
        const height = 400;

        if (!this.view3D.isInitialized) {
            this.view3D.scene = new THREE.Scene();
            this.view3D.scene.background = new THREE.Color(0xf5f5f5);

            this.view3D.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);

            this.view3D.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            this.view3D.renderer.setSize(width, height);
            this.view3D.renderer.setPixelRatio(window.devicePixelRatio);
            this.view3D.renderer.shadowMap.enabled = true;
            this.view3D.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

            const canvas = this.view3D.renderer.domElement;
            canvas.className = 'view-3d-canvas';
            canvas.id = 'view3DCanvas';

            const oldCanvas = document.getElementById('view3DCanvas');
            if (oldCanvas && oldCanvas.parentNode) {
                oldCanvas.parentNode.replaceChild(canvas, oldCanvas);
            }

            this.view3D.isInitialized = true;
        }

        this.view3D.scene.clear();

        this.add3DLights();
        this.add3DRooms(data.rooms);
        this.add3DFurniture(data.furniture);
        this.add3DFloor();

        this.reset3DView();

        this.setup3DMouseControls();

        if (view3DLoading) {
            view3DLoading.style.display = 'none';
        }
        if (this.view3D.renderer && this.view3D.renderer.domElement) {
            this.view3D.renderer.domElement.style.display = 'block';
        }

        this.animate3D();
    }

    add3DLights() {
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.view3D.scene.add(ambientLight);

        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(10, 20, 10);
        directionalLight.castShadow = true;
        directionalLight.shadow.mapSize.width = 2048;
        directionalLight.shadow.mapSize.height = 2048;
        directionalLight.shadow.camera.near = 0.5;
        directionalLight.shadow.camera.far = 50;
        directionalLight.shadow.camera.left = -20;
        directionalLight.shadow.camera.right = 20;
        directionalLight.shadow.camera.top = 20;
        directionalLight.shadow.camera.bottom = -20;
        this.view3D.scene.add(directionalLight);

        const fillLight = new THREE.DirectionalLight(0x8888ff, 0.3);
        fillLight.position.set(-5, 10, -5);
        this.view3D.scene.add(fillLight);
    }

    add3DRooms(rooms) {
        rooms.forEach(room => {
            const wallHeight = room.height || 2.5;

            const floorGeometry = new THREE.BoxGeometry(room.width, 0.1, room.depth);
            const floorMaterial = new THREE.MeshStandardMaterial({
                color: room.color || 0xcccccc,
                roughness: 0.8,
                metalness: 0.1
            });
            const floor = new THREE.Mesh(floorGeometry, floorMaterial);
            floor.position.set(room.x + room.width / 2, 0.05, room.z + room.depth / 2);
            floor.receiveShadow = true;
            floor.userData = { type: 'floor', name: room.name };
            this.view3D.scene.add(floor);

            this.add3DWalls(room, wallHeight);
        });
    }

    add3DWalls(room, wallHeight) {
        const wallMaterial = new THREE.MeshStandardMaterial({
            color: 0xfafafa,
            roughness: 0.9,
            metalness: 0
        });

        const wallThickness = 0.2;

        const backWall = new THREE.Mesh(
            new THREE.BoxGeometry(room.width, wallHeight, wallThickness),
            wallMaterial
        );
        backWall.position.set(room.x + room.width / 2, wallHeight / 2, room.z);
        backWall.castShadow = true;
        backWall.receiveShadow = true;
        this.view3D.scene.add(backWall);

        const frontWall = new THREE.Mesh(
            new THREE.BoxGeometry(room.width, wallHeight, wallThickness),
            wallMaterial
        );
        frontWall.position.set(room.x + room.width / 2, wallHeight / 2, room.z + room.depth);
        frontWall.castShadow = true;
        frontWall.receiveShadow = true;
        this.view3D.scene.add(frontWall);

        const leftWall = new THREE.Mesh(
            new THREE.BoxGeometry(wallThickness, wallHeight, room.depth),
            wallMaterial
        );
        leftWall.position.set(room.x, wallHeight / 2, room.z + room.depth / 2);
        leftWall.castShadow = true;
        leftWall.receiveShadow = true;
        this.view3D.scene.add(leftWall);

        const rightWall = new THREE.Mesh(
            new THREE.BoxGeometry(wallThickness, wallHeight, room.depth),
            wallMaterial
        );
        rightWall.position.set(room.x + room.width, wallHeight / 2, room.z + room.depth / 2);
        rightWall.castShadow = true;
        rightWall.receiveShadow = true;
        this.view3D.scene.add(rightWall);
    }

    add3DFurniture(furniture) {
        furniture.forEach(item => {
            const mesh = this.create3DFurnitureMesh(item);
            if (mesh) {
                this.view3D.scene.add(mesh);
            }
        });
    }

    create3DFurnitureMesh(item) {
        let geometry;
        const material = new THREE.MeshStandardMaterial({
            color: new THREE.Color(item.color),
            roughness: 0.7,
            metalness: 0.1
        });

        const type = item.type || 'box';

        switch (type) {
            case 'bed':
                geometry = new THREE.BoxGeometry(item.width, item.height, item.depth);
                break;
            case 'sofa':
                geometry = new THREE.BoxGeometry(item.width, item.height, item.depth);
                break;
            case 'chair':
                const chairGroup = new THREE.Group();
                const seatGeometry = new THREE.BoxGeometry(item.width, item.height * 0.4, item.depth);
                const seat = new THREE.Mesh(seatGeometry, material);
                seat.position.y = item.height * 0.2;
                chairGroup.add(seat);

                const backGeometry = new THREE.BoxGeometry(item.width, item.height * 0.6, item.depth * 0.2);
                const back = new THREE.Mesh(backGeometry, material);
                back.position.y = item.height * 0.5;
                back.position.z = -item.depth * 0.4;
                chairGroup.add(back);

                chairGroup.position.set(item.x + item.width / 2, 0, item.z + item.depth / 2);
                chairGroup.castShadow = true;
                chairGroup.receiveShadow = true;
                chairGroup.userData = { type: 'furniture', name: item.name };
                return chairGroup;
            case 'table':
            case 'desk':
            case 'coffeetable':
            case 'diningtable':
                geometry = new THREE.BoxGeometry(item.width, item.height, item.depth);
                break;
            case 'wardrobe':
            case 'bookshelf':
            case 'cabinet':
                geometry = new THREE.BoxGeometry(item.width, item.height, item.depth);
                break;
            case 'refrigerator':
                geometry = new THREE.BoxGeometry(item.width, item.height, item.depth);
                break;
            case 'bathtub':
                geometry = new THREE.BoxGeometry(item.width, item.height, item.depth);
                break;
            case 'toilet':
                geometry = new THREE.BoxGeometry(item.width, item.height, item.depth);
                break;
            case 'sink':
                geometry = new THREE.BoxGeometry(item.width, item.height, item.depth);
                break;
            case 'plant':
                const plantGroup = new THREE.Group();
                const potGeometry = new THREE.CylinderGeometry(item.width * 0.4, item.width * 0.35, item.height * 0.3, 8);
                const potMaterial = new THREE.MeshStandardMaterial({
                    color: 0x8B4513,
                    roughness: 0.8
                });
                const pot = new THREE.Mesh(potGeometry, potMaterial);
                pot.position.y = item.height * 0.15;
                plantGroup.add(pot);

                const foliageGeometry = new THREE.SphereGeometry(item.width * 0.5, 8, 6);
                const foliageMaterial = new THREE.MeshStandardMaterial({
                    color: item.color,
                    roughness: 0.9
                });
                const foliage = new THREE.Mesh(foliageGeometry, foliageMaterial);
                foliage.position.y = item.height * 0.3 + item.width * 0.5;
                plantGroup.add(foliage);

                plantGroup.position.set(item.x + item.width / 2, 0, item.z + item.depth / 2);
                plantGroup.castShadow = true;
                plantGroup.userData = { type: 'furniture', name: item.name };
                return plantGroup;
            case 'mirror':
                const mirrorGroup = new THREE.Group();
                const frameGeometry = new THREE.BoxGeometry(item.width + 0.1, item.height + 0.1, 0.1);
                const frameMaterial = new THREE.MeshStandardMaterial({
                    color: item.color,
                    roughness: 0.5,
                    metalness: 0.5
                });
                const frame = new THREE.Mesh(frameGeometry, frameMaterial);
                mirrorGroup.add(frame);

                const mirrorGeometry = new THREE.PlaneGeometry(item.width, item.height);
                const mirrorMaterial = new THREE.MeshStandardMaterial({
                    color: 0xffffff,
                    roughness: 0.1,
                    metalness: 0.9
                });
                const mirror = new THREE.Mesh(mirrorGeometry, mirrorMaterial);
                mirror.position.z = 0.06;
                mirrorGroup.add(mirror);

                mirrorGroup.position.set(item.x + item.width / 2, item.height / 2, item.z);
                mirrorGroup.castShadow = true;
                mirrorGroup.userData = { type: 'furniture', name: item.name };
                return mirrorGroup;
            default:
                geometry = new THREE.BoxGeometry(item.width, item.height, item.depth);
        }

        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(
            item.x + item.width / 2,
            item.height / 2,
            item.z + item.depth / 2
        );
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { type: 'furniture', name: item.name };

        return mesh;
    }

    add3DFloor() {
        const gridHelper = new THREE.GridHelper(50, 50, 0xaaaaaa, 0xdddddd);
        gridHelper.position.y = 0.01;
        this.view3D.scene.add(gridHelper);
    }

    setup3DMouseControls() {
        const canvas = this.view3D.renderer?.domElement;
        if (!canvas) return;

        canvas.addEventListener('mousedown', (e) => {
            this.view3D.isDragging = true;
            this.view3D.previousMousePosition = {
                x: e.clientX,
                y: e.clientY
            };
        });

        canvas.addEventListener('mousemove', (e) => {
            if (!this.view3D.isDragging) return;

            const deltaX = e.clientX - this.view3D.previousMousePosition.x;
            const deltaY = e.clientY - this.view3D.previousMousePosition.y;

            this.view3D.cameraRotationY += deltaX * 0.01;
            this.view3D.cameraRotationX += deltaY * 0.01;

            this.view3D.cameraRotationX = Math.max(0.1, Math.min(Math.PI / 2 - 0.1, this.view3D.cameraRotationX));

            this.update3DCameraPosition();

            this.view3D.previousMousePosition = {
                x: e.clientX,
                y: e.clientY
            };
        });

        canvas.addEventListener('mouseup', () => {
            this.view3D.isDragging = false;
        });

        canvas.addEventListener('mouseleave', () => {
            this.view3D.isDragging = false;
        });

        canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            if (e.deltaY < 0) {
                this.zoom3DView('in');
            } else {
                this.zoom3DView('out');
            }
        });
    }

    update3DCameraPosition() {
        if (!this.view3D.camera) return;

        const x = this.view3D.cameraDistance * Math.sin(this.view3D.cameraRotationY) * Math.cos(this.view3D.cameraRotationX);
        const y = this.view3D.cameraDistance * Math.sin(this.view3D.cameraRotationX);
        const z = this.view3D.cameraDistance * Math.cos(this.view3D.cameraRotationY) * Math.cos(this.view3D.cameraRotationX);

        this.view3D.camera.position.set(x, y, z);
        this.view3D.camera.lookAt(0, 2, 0);
    }

    set3DView(viewType) {
        if (!this.view3D.camera) return;

        switch (viewType) {
            case 'top':
                this.view3D.cameraRotationX = Math.PI / 2 - 0.01;
                this.view3D.cameraRotationY = 0;
                break;
            case 'front':
                this.view3D.cameraRotationX = 0.3;
                this.view3D.cameraRotationY = 0;
                break;
            case 'left':
                this.view3D.cameraRotationX = 0.3;
                this.view3D.cameraRotationY = Math.PI / 2;
                break;
            case 'free':
                break;
        }
        this.update3DCameraPosition();
    }

    rotate3DView(direction) {
        if (!this.view3D.camera) return;

        const angle = Math.PI / 8;
        if (direction === 'left') {
            this.view3D.cameraRotationY -= angle;
        } else {
            this.view3D.cameraRotationY += angle;
        }
        this.update3DCameraPosition();
    }

    zoom3DView(direction) {
        if (!this.view3D.camera) return;

        const zoomFactor = 0.85;
        if (direction === 'in') {
            this.view3D.cameraDistance *= zoomFactor;
        } else {
            this.view3D.cameraDistance /= zoomFactor;
        }

        this.view3D.cameraDistance = Math.max(5, Math.min(50, this.view3D.cameraDistance));
        this.update3DCameraPosition();
    }

    reset3DView() {
        this.view3D.cameraDistance = 15;
        this.view3D.cameraRotationX = Math.PI / 4;
        this.view3D.cameraRotationY = Math.PI / 4;
        this.update3DCameraPosition();
    }

    animate3D() {
        if (!this.view3D.isInitialized) return;

        requestAnimationFrame(() => this.animate3D());

        if (this.view3D.renderer && this.view3D.scene && this.view3D.camera) {
            this.view3D.renderer.render(this.view3D.scene, this.view3D.camera);
        }
    }

    hide3DView() {
        const view3DModal = document.getElementById('view3DModal');
        if (view3DModal) {
            view3DModal.style.display = 'none';
        }
    }

    setupCategoryFilters() {
        const categoryBtns = document.querySelectorAll('.category-btn');
        categoryBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                categoryBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.renderFurniturePanel(btn.dataset.category);
            });
        });
    }

    renderFurniturePanel(category) {
        const container = document.getElementById('furnitureItems');
        container.innerHTML = '';

        const filteredFurniture = category === 'all' 
            ? this.furniture 
            : this.furniture.filter(f => f.category === category);

        filteredFurniture.forEach((item, index) => {
            this.createFurnitureSource(item, index);
        });
    }

    createFurnitureSource(item, index) {
        const container = document.getElementById('furnitureItems');
        
        const sourceDiv = document.createElement('div');
        sourceDiv.className = 'furniture-source';
        sourceDiv.dataset.furnitureId = item.id;
        sourceDiv.dataset.index = index;
        
        const scale = 0.5;
        const previewWidth = Math.min(item.width * scale, 80);
        const previewHeight = Math.min(item.height * scale, 60);
        
        const previewDiv = document.createElement('div');
        previewDiv.className = 'furniture-preview';
        previewDiv.style.width = previewWidth + 'px';
        previewDiv.style.height = previewHeight + 'px';
        previewDiv.style.backgroundColor = item.defaultColor;
        previewDiv.textContent = item.name;
        previewDiv.style.fontSize = Math.min(10, previewWidth / 5) + 'px';
        
        this.applyShapeToElement(previewDiv, item.defaultShape, previewWidth, previewHeight);
        
        const shapeIndicator = document.createElement('div');
        shapeIndicator.className = 'shape-indicator';
        shapeIndicator.textContent = item.shapeLabels[item.defaultShape] || item.defaultShape;
        shapeIndicator.title = '形状: ' + (item.shapeLabels[item.defaultShape] || item.defaultShape);
        
        const labelDiv = document.createElement('div');
        labelDiv.className = 'furniture-label';
        labelDiv.textContent = item.name;
        
        sourceDiv.appendChild(previewDiv);
        sourceDiv.appendChild(shapeIndicator);
        sourceDiv.appendChild(labelDiv);
        
        let dragStartX = 0;
        let dragStartY = 0;
        let isDragging = false;
        const dragThreshold = 5;
        
        sourceDiv.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            isDragging = false;
            
            const handleMouseMove = (moveEvent) => {
                const deltaX = Math.abs(moveEvent.clientX - dragStartX);
                const deltaY = Math.abs(moveEvent.clientY - dragStartY);
                
                if (!isDragging && (deltaX > dragThreshold || deltaY > dragThreshold)) {
                    isDragging = true;
                    document.removeEventListener('mousemove', handleMouseMove);
                    document.removeEventListener('mouseup', handleMouseUp);
                    this.startDragFromSource(e, item, index);
                }
            };
            
            const handleMouseUp = (upEvent) => {
                document.removeEventListener('mousemove', handleMouseMove);
                document.removeEventListener('mouseup', handleMouseUp);
                
                if (!isDragging) {
                    this.showFurnitureModal(null, true, item);
                }
            };
            
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
        });
        
        container.appendChild(sourceDiv);
    }

    applyShapeToElement(element, shape, width, height) {
        element.style.borderRadius = '4px';
        element.style.clipPath = '';
        
        switch (shape) {
            case 'circle':
                element.style.borderRadius = '50%';
                break;
            case 'rounded':
                element.style.borderRadius = Math.min(width, height) * 0.2 + 'px';
                break;
            case 'square':
                const size = Math.min(width, height);
                element.style.width = size + 'px';
                element.style.height = size + 'px';
                break;
            case 'ellipse':
                element.style.borderRadius = '50%';
                break;
            case 'hexagon':
                element.style.clipPath = 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)';
                element.style.borderRadius = '0';
                break;
            case 'lShape':
                element.style.clipPath = 'polygon(0% 0%, 60% 0%, 60% 40%, 100% 40%, 100% 100%, 0% 100%)';
                element.style.borderRadius = '0';
                break;
            case 'uShape':
                element.style.clipPath = 'polygon(0% 0%, 35% 0%, 35% 60%, 65% 60%, 65% 0%, 100% 0%, 100% 100%, 0% 100%)';
                element.style.borderRadius = '0';
                break;
        }
    }

    drawShape(ctx, shape, x, y, width, height, color) {
        ctx.fillStyle = color;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.lineWidth = 2;
        
        switch (shape) {
            case 'rectangle':
            case 'square':
                ctx.beginPath();
                ctx.rect(x, y, width, height);
                ctx.fill();
                ctx.stroke();
                break;
                
            case 'rounded':
                const radius = Math.min(width, height) * 0.15;
                ctx.beginPath();
                ctx.moveTo(x + radius, y);
                ctx.lineTo(x + width - radius, y);
                ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
                ctx.lineTo(x + width, y + height - radius);
                ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
                ctx.lineTo(x + radius, y + height);
                ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
                ctx.lineTo(x, y + radius);
                ctx.quadraticCurveTo(x, y, x + radius, y);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                break;
                
            case 'circle':
                const circleRadius = Math.min(width, height) / 2;
                ctx.beginPath();
                ctx.arc(x + width / 2, y + height / 2, circleRadius, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                break;
                
            case 'ellipse':
                ctx.beginPath();
                ctx.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                break;
                
            case 'hexagon':
                ctx.beginPath();
                const hcx = x + width / 2;
                const hcy = y + height / 2;
                const hRadius = Math.min(width, height) / 2;
                for (let i = 0; i < 6; i++) {
                    const angle = (Math.PI / 3) * i - Math.PI / 2;
                    const hx = hcx + hRadius * Math.cos(angle);
                    const hy = hcy + hRadius * Math.sin(angle);
                    if (i === 0) {
                        ctx.moveTo(hx, hy);
                    } else {
                        ctx.lineTo(hx, hy);
                    }
                }
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                break;
                
            case 'lShape':
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + width * 0.6, y);
                ctx.lineTo(x + width * 0.6, y + height * 0.4);
                ctx.lineTo(x + width, y + height * 0.4);
                ctx.lineTo(x + width, y + height);
                ctx.lineTo(x, y + height);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                break;
                
            case 'uShape':
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + width * 0.35, y);
                ctx.lineTo(x + width * 0.35, y + height * 0.6);
                ctx.lineTo(x + width * 0.65, y + height * 0.6);
                ctx.lineTo(x + width * 0.65, y);
                ctx.lineTo(x + width, y);
                ctx.lineTo(x + width, y + height);
                ctx.lineTo(x, y + height);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                break;
                
            default:
                ctx.beginPath();
                ctx.rect(x, y, width, height);
                ctx.fill();
                ctx.stroke();
        }
    }

    startDragFromSource(e, item, index) {
        e.preventDefault();
        e.stopPropagation();
        
        const canvasRect = this.canvas.getBoundingClientRect();
        
        let scaledWidth = item.width;
        let scaledHeight = item.height;
        
        if (this.autoScaleEnabled && this.currentFloorplan) {
            const scaleInfo = this.calculateOptimalScale(item);
            scaledWidth = scaleInfo.width;
            scaledHeight = scaleInfo.height;
            this.currentScaleFactor = scaleInfo.scale;
        }
        
        this.draggedFurniture = {
            ...item,
            color: item.defaultColor,
            shape: item.defaultShape,
            width: scaledWidth,
            height: scaledHeight,
            originalWidth: item.width,
            originalHeight: item.height,
            scaleFactor: this.currentScaleFactor,
            x: e.clientX - canvasRect.left - scaledWidth / 2,
            y: e.clientY - canvasRect.top - scaledHeight / 2,
            uid: Date.now()
        };
        
        this.draggedSourceIndex = index;
        this.isDraggingPlaced = false;
        
        this.showDragGhost(this.draggedFurniture, e.clientX, e.clientY);
        
        document.addEventListener('mousemove', this.handleDragMoveBound);
        document.addEventListener('mouseup', this.handleDragEndBound);
    }

    showDragGhost(item, clientX, clientY) {
        const existingGhost = document.querySelector('.drag-ghost');
        if (existingGhost) {
            existingGhost.remove();
        }
        
        const ghost = document.createElement('div');
        ghost.className = 'drag-ghost';
        ghost.style.position = 'fixed';
        ghost.style.pointerEvents = 'none';
        ghost.style.zIndex = '9999';
        ghost.style.opacity = '0.8';
        
        ghost.style.width = item.width + 'px';
        ghost.style.height = item.height + 'px';
        ghost.style.backgroundColor = item.color;
        ghost.style.display = 'flex';
        ghost.style.alignItems = 'center';
        ghost.style.justifyContent = 'center';
        ghost.style.fontSize = '12px';
        ghost.style.color = 'white';
        ghost.style.textShadow = '1px 1px 2px rgba(0, 0, 0, 0.5)';
        ghost.style.fontWeight = 'bold';
        ghost.style.border = '2px solid rgba(0, 0, 0, 0.2)';
        ghost.style.boxSizing = 'border-box';
        ghost.textContent = item.name;
        
        this.applyShapeToElement(ghost, item.shape, item.width, item.height);
        
        ghost.style.left = (clientX - item.width / 2) + 'px';
        ghost.style.top = (clientY - item.height / 2) + 'px';
        
        document.body.appendChild(ghost);
    }

    handleDragMove(e) {
        const ghost = document.querySelector('.drag-ghost');
        if (ghost && this.draggedFurniture) {
            ghost.style.left = (e.clientX - this.draggedFurniture.width / 2) + 'px';
            ghost.style.top = (e.clientY - this.draggedFurniture.height / 2) + 'px';
        }
    }

    handleDragEnd(e) {
        document.removeEventListener('mousemove', this.handleDragMoveBound);
        document.removeEventListener('mouseup', this.handleDragEndBound);
        
        const ghost = document.querySelector('.drag-ghost');
        if (ghost) {
            ghost.remove();
        }
        
        if (!this.draggedFurniture) return;
        
        const canvasRect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - canvasRect.left;
        const mouseY = e.clientY - canvasRect.top;
        
        const isMouseOnCanvas = mouseX >= 0 && mouseX <= this.canvas.width &&
                               mouseY >= 0 && mouseY <= this.canvas.height;
        
        const canPlace = isMouseOnCanvas && (this.currentFloorplan || this.drawingMode);
        
        if (canPlace) {
            let x = mouseX - this.draggedFurniture.width / 2;
            let y = mouseY - this.draggedFurniture.height / 2;
            
            x = Math.max(0, Math.min(x, this.canvas.width - this.draggedFurniture.width));
            y = Math.max(0, Math.min(y, this.canvas.height - this.draggedFurniture.height));
            
            if (!this.currentFloorplan && this.drawingMode) {
                this.currentFloorplan = {
                    id: 'custom',
                    name: '自定义户型',
                    width: this.canvas.width,
                    height: this.canvas.height,
                    rooms: []
                };
            }
            
            this.pendingFurnitureData = { ...this.draggedFurniture };
            this.pendingFurnitureX = x;
            this.pendingFurnitureY = y;
            
            this.showFurnitureModal(null, true, this.pendingFurnitureData);
        }
        
        this.draggedFurniture = null;
        this.draggedSourceIndex = null;
    }

    calculateOptimalScale(item) {
        if (!this.currentFloorplan || !this.currentFloorplan.rooms.length) {
            return { width: item.width, height: item.height, scale: 1.0 };
        }
        
        let targetRoom = null;
        let largestArea = 0;
        
        this.currentFloorplan.rooms.forEach(room => {
            const area = room.width * room.height;
            if (area > largestArea) {
                largestArea = area;
                targetRoom = room;
            }
        });
        
        if (!targetRoom) {
            return { width: item.width, height: item.height, scale: 1.0 };
        }
        
        const roomArea = targetRoom.width * targetRoom.height;
        
        let maxRatio = 0.25;
        let minRatio = 0.05;
        
        if (roomArea < 40000) {
            maxRatio = 0.2;
            minRatio = 0.04;
        } else if (roomArea > 100000) {
            maxRatio = 0.3;
            minRatio = 0.06;
        }
        
        const itemArea = item.width * item.height;
        const targetItemArea = roomArea * maxRatio;
        
        const scale = Math.sqrt(targetItemArea / itemArea);
        
        const finalScale = Math.max(0.3, Math.min(2.0, scale));
        
        return {
            width: Math.round(item.width * finalScale),
            height: Math.round(item.height * finalScale),
            scale: finalScale
        };
    }

    placeFurniture(furnitureData) {
        this.placedFurniture.push(furnitureData);
        this.renderPlacedFurniture();
    }

    renderPlacedFurniture() {
        this.placedFurnitureContainer.innerHTML = '';
        
        this.placedFurniture.forEach((item, index) => {
            const div = document.createElement('div');
            div.className = 'furniture-item';
            div.dataset.index = index;
            div.dataset.uid = item.uid;
            
            div.style.left = item.x + 'px';
            div.style.top = item.y + 'px';
            div.style.width = item.width + 'px';
            div.style.height = item.height + 'px';
            div.style.backgroundColor = item.color;
            div.textContent = item.name;
            div.style.fontSize = Math.min(12, item.width / 8) + 'px';
            
            this.applyShapeToElement(div, item.shape || 'rectangle', item.width, item.height);
            
            if (item.scaleFactor && item.scaleFactor !== 1.0) {
                const scaleBadge = document.createElement('div');
                scaleBadge.className = 'scale-badge';
                scaleBadge.textContent = (item.scaleFactor * 100).toFixed(0) + '%';
                scaleBadge.title = '缩放比例: ' + (item.scaleFactor * 100).toFixed(0) + '%';
                div.appendChild(scaleBadge);
            }
            
            div.addEventListener('mousedown', (e) => {
                this.startDragPlaced(e, index);
            });
            
            this.placedFurnitureContainer.appendChild(div);
        });
    }

    startDragPlaced(e, index) {
        e.preventDefault();
        e.stopPropagation();
        
        this.isDraggingPlaced = true;
        this.draggedFurniture = this.placedFurniture[index];
        this.draggedSourceIndex = index;
        
        const rect = e.target.getBoundingClientRect();
        this.dragOffsetX = e.clientX - rect.left;
        this.dragOffsetY = e.clientY - rect.top;
        
        e.target.classList.add('selected');
        
        document.addEventListener('mousemove', this.handleDragPlacedMoveBound);
        document.addEventListener('mouseup', this.handleDragPlacedEndBound);
    }

    handleDragPlacedMove(e) {
        if (!this.isDraggingPlaced || !this.draggedFurniture) return;
        
        this.dragOccurred = true;
        
        this.checkDeleteZone(e.clientX, e.clientY);
        
        const canvasRect = this.canvas.getBoundingClientRect();
        let x = e.clientX - canvasRect.left - this.dragOffsetX;
        let y = e.clientY - canvasRect.top - this.dragOffsetY;
        
        x = Math.max(0, Math.min(x, this.canvas.width - this.draggedFurniture.width));
        y = Math.max(0, Math.min(y, this.canvas.height - this.draggedFurniture.height));
        
        this.draggedFurniture.x = x;
        this.draggedFurniture.y = y;
        
        const itemDiv = this.placedFurnitureContainer.querySelector(`[data-index="${this.draggedSourceIndex}"]`);
        if (itemDiv) {
            itemDiv.style.left = x + 'px';
            itemDiv.style.top = y + 'px';
        }
    }
    
    checkDeleteZone(clientX, clientY) {
        if (!this.deleteZone) return;
        
        const deleteZoneRect = this.deleteZone.getBoundingClientRect();
        const isOver = clientX >= deleteZoneRect.left && 
                       clientX <= deleteZoneRect.right &&
                       clientY >= deleteZoneRect.top && 
                       clientY <= deleteZoneRect.bottom;
        
        if (isOver !== this.isOverDeleteZone) {
            this.isOverDeleteZone = isOver;
            if (isOver) {
                this.deleteZone.classList.add('active');
            } else {
                this.deleteZone.classList.remove('active');
            }
        }
    }

    handleDragPlacedEnd(e) {
        document.removeEventListener('mousemove', this.handleDragPlacedMoveBound);
        document.removeEventListener('mouseup', this.handleDragPlacedEndBound);
        
        const shouldDelete = this.isOverDeleteZone;
        
        if (this.isOverDeleteZone && this.draggedSourceIndex !== null) {
            this.removePlacedFurniture(this.draggedSourceIndex);
        }
        
        setTimeout(() => {
            this.isDraggingPlaced = false;
        }, 100);
        
        if (this.deleteZone) {
            this.deleteZone.classList.remove('active');
        }
        this.isOverDeleteZone = false;
        
        const items = this.placedFurnitureContainer.querySelectorAll('.furniture-item');
        items.forEach(item => item.classList.remove('selected'));
        
        this.draggedFurniture = null;
        this.draggedSourceIndex = null;
    }

    showFurnitureModal(index, isFromSource = false, sourceItem = null) {
        if (isFromSource && sourceItem) {
            this.selectedFurniture = null;
            this.currentFurnitureData = {
                ...sourceItem,
                color: sourceItem.defaultColor,
                shape: sourceItem.defaultShape,
                width: sourceItem.width,
                height: sourceItem.height,
                originalWidth: sourceItem.width,
                originalHeight: sourceItem.height,
                scaleFactor: 1.0
            };
        } else {
            this.selectedFurniture = index;
            this.currentFurnitureData = this.placedFurniture[index];
        }
        
        const originalItem = this.furniture.find(f => f.id === this.currentFurnitureData.id);
        if (!originalItem) return;
        
        const colorContainer = document.getElementById('colorOptions');
        colorContainer.innerHTML = '';
        
        this.selectedColorIndex = originalItem.availableColors.indexOf(this.currentFurnitureData.color);
        if (this.selectedColorIndex === -1) this.selectedColorIndex = 0;
        
        originalItem.availableColors.forEach((color, idx) => {
            const option = document.createElement('div');
            option.className = 'color-option' + (idx === this.selectedColorIndex ? ' selected' : '');
            option.style.backgroundColor = color;
            option.dataset.index = idx;
            
            option.addEventListener('click', () => {
                document.querySelectorAll('.color-option').forEach(o => o.classList.remove('selected'));
                option.classList.add('selected');
                this.selectedColorIndex = idx;
            });
            
            colorContainer.appendChild(option);
        });
        
        const shapeContainer = document.getElementById('shapeOptions');
        shapeContainer.innerHTML = '';
        
        const currentShape = this.currentFurnitureData.shape || originalItem.defaultShape;
        this.selectedShapeIndex = originalItem.availableShapes.indexOf(currentShape);
        if (this.selectedShapeIndex === -1) this.selectedShapeIndex = 0;
        
        originalItem.availableShapes.forEach((shapeId, idx) => {
            const shapeLabel = originalItem.shapeLabels[shapeId] || shapeId;
            const shapeInfo = this.shapes.find(s => s.id === shapeId);
            
            const option = document.createElement('div');
            option.className = 'shape-option' + (idx === this.selectedShapeIndex ? ' selected' : '');
            option.dataset.index = idx;
            option.dataset.shape = shapeId;
            
            const icon = document.createElement('span');
            icon.className = 'shape-icon';
            icon.textContent = shapeInfo?.icon || '▢';
            
            const label = document.createElement('span');
            label.className = 'shape-label';
            label.textContent = shapeLabel;
            
            option.appendChild(icon);
            option.appendChild(label);
            
            const previewCanvas = document.createElement('canvas');
            previewCanvas.width = 50;
            previewCanvas.height = 50;
            previewCanvas.className = 'shape-preview-canvas';
            const pctx = previewCanvas.getContext('2d');
            pctx.clearRect(0, 0, 50, 50);
            this.drawShape(pctx, shapeId, 5, 5, 40, 40, originalItem.defaultColor);
            option.appendChild(previewCanvas);
            
            option.addEventListener('click', () => {
                document.querySelectorAll('.shape-option').forEach(o => o.classList.remove('selected'));
                option.classList.add('selected');
                this.selectedShapeIndex = idx;
            });
            
            shapeContainer.appendChild(option);
        });
        
        const scaleContainer = document.getElementById('scaleOptions');
        if (scaleContainer) {
            const scaleSlider = document.getElementById('scaleSlider');
            const scaleValue = document.getElementById('scaleValue');
            
            const currentScale = this.currentFurnitureData.scaleFactor || 1.0;
            scaleSlider.value = currentScale * 100;
            scaleValue.textContent = Math.round(currentScale * 100) + '%';
            
            scaleSlider.addEventListener('input', (e) => {
                const val = parseInt(e.target.value);
                scaleValue.textContent = val + '%';
            });
        }
        
        document.getElementById('furnitureModal').style.display = 'flex';
    }

    confirmFurnitureChange() {
        const originalItem = this.furniture.find(f => f.id === this.currentFurnitureData.id);
        if (!originalItem) {
            this.hideFurnitureModal();
            return;
        }
        
        const newColor = originalItem.availableColors[this.selectedColorIndex];
        const newShape = originalItem.availableShapes[this.selectedShapeIndex];
        
        if (this.pendingFurnitureData !== null) {
            const scaleSlider = document.getElementById('scaleSlider');
            let newScale = 1.0;
            if (scaleSlider) {
                newScale = parseInt(scaleSlider.value) / 100;
            }
            
            this.placeFurniture({
                ...this.pendingFurnitureData,
                color: newColor,
                shape: newShape,
                width: Math.round(this.pendingFurnitureData.originalWidth * newScale),
                height: Math.round(this.pendingFurnitureData.originalHeight * newScale),
                scaleFactor: newScale,
                x: this.pendingFurnitureX,
                y: this.pendingFurnitureY
            });
            
            this.pendingFurnitureData = null;
            this.pendingFurnitureX = 0;
            this.pendingFurnitureY = 0;
        } else if (this.selectedFurniture !== null) {
            this.placedFurniture[this.selectedFurniture].color = newColor;
            
            if (newShape) {
                this.placedFurniture[this.selectedFurniture].shape = newShape;
            }
            
            const scaleSlider = document.getElementById('scaleSlider');
            if (scaleSlider) {
                const newScale = parseInt(scaleSlider.value) / 100;
                const originalData = this.placedFurniture[this.selectedFurniture];
                originalData.width = Math.round(originalData.originalWidth * newScale);
                originalData.height = Math.round(originalData.originalHeight * newScale);
                originalData.scaleFactor = newScale;
            }
            
            this.renderPlacedFurniture();
        } else {
            originalItem.defaultColor = newColor;
            if (newShape) {
                originalItem.defaultShape = newShape;
            }
            
            const activeCategoryBtn = document.querySelector('.category-btn.active');
            const activeCategory = activeCategoryBtn ? activeCategoryBtn.dataset.category : 'all';
            this.renderFurniturePanel(activeCategory);
        }
        
        this.hideFurnitureModal();
    }

    hideFurnitureModal() {
        document.getElementById('furnitureModal').style.display = 'none';
        this.selectedFurniture = null;
        this.currentFurnitureData = null;
        
        if (this.pendingFurnitureData !== null) {
            this.pendingFurnitureData = null;
            this.pendingFurnitureX = 0;
            this.pendingFurnitureY = 0;
        }
    }

    removePlacedFurniture(index) {
        this.placedFurniture.splice(index, 1);
        this.renderPlacedFurniture();
    }

    setTool(tool) {
        this.currentTool = tool;
        document.getElementById('drawRoomBtn').classList.remove('active');
        document.getElementById('drawWallBtn').classList.remove('active');
        document.getElementById('eraserBtn').classList.remove('active');
        
        switch (tool) {
            case 'room':
                document.getElementById('drawRoomBtn').classList.add('active');
                break;
            case 'wall':
                document.getElementById('drawWallBtn').classList.add('active');
                break;
            case 'eraser':
                document.getElementById('eraserBtn').classList.add('active');
                break;
        }
    }

    handleCanvasMouseDown(e) {
        if (!this.drawingMode) return;
        
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        if (this.currentTool === 'eraser') {
            this.eraseAt(x, y);
            return;
        }
        
        this.isDrawing = true;
        this.drawStartX = x;
        this.drawStartY = y;
        this.tempRectangle = { x, y, width: 0, height: 0 };
    }

    handleCanvasMouseMove(e) {
        if (!this.isDrawing || !this.tempRectangle) return;
        
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        this.tempRectangle.width = x - this.drawStartX;
        this.tempRectangle.height = y - this.drawStartY;
        
        this.redrawWithTemp();
    }

    handleCanvasMouseUp(e) {
        if (!this.isDrawing || !this.tempRectangle) {
            this.isDrawing = false;
            return;
        }
        
        this.isDrawing = false;
        
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        let roomX = Math.min(this.drawStartX, x);
        let roomY = Math.min(this.drawStartY, y);
        let roomWidth = Math.abs(x - this.drawStartX);
        let roomHeight = Math.abs(y - this.drawStartY);
        
        if (roomWidth > 20 && roomHeight > 20 && this.currentFloorplan) {
            const roomType = document.getElementById('roomTypeSelect').value;
            const roomName = document.getElementById('roomNameInput').value || this.getRoomTypeName(roomType);
            
            this.currentFloorplan.rooms.push({
                type: roomType,
                x: roomX,
                y: roomY,
                width: roomWidth,
                height: roomHeight,
                name: roomName
            });
            
            this.redrawFloorplan();
        }
        
        this.tempRectangle = null;
    }

    getRoomTypeName(type) {
        const names = {
            living: '客厅',
            bedroom: '卧室',
            kitchen: '厨房',
            bathroom: '卫生间',
            dining: '餐厅',
            study: '书房'
        };
        return names[type] || '房间';
    }

    eraseAt(x, y) {
        if (!this.currentFloorplan) return;
        
        this.currentFloorplan.rooms = this.currentFloorplan.rooms.filter(room => {
            return !(x >= room.x && x <= room.x + room.width &&
                    y >= room.y && y <= room.y + room.height);
        });
        
        this.redrawFloorplan();
    }

    redrawWithTemp() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.drawGrid();
        
        if (this.currentFloorplan) {
            this.currentFloorplan.rooms.forEach(room => {
                this.drawRoom(room);
            });
        }
        
        if (this.tempRectangle) {
            const roomType = document.getElementById('roomTypeSelect').value;
            this.ctx.fillStyle = this.getRoomColor(roomType);
            this.ctx.globalAlpha = 0.5;
            
            let x = this.tempRectangle.width >= 0 ? this.tempRectangle.x : this.tempRectangle.x + this.tempRectangle.width;
            let y = this.tempRectangle.height >= 0 ? this.tempRectangle.y : this.tempRectangle.y + this.tempRectangle.height;
            let width = Math.abs(this.tempRectangle.width);
            let height = Math.abs(this.tempRectangle.height);
            
            this.ctx.fillRect(x, y, width, height);
            this.ctx.globalAlpha = 1;
            
            this.ctx.strokeStyle = '#333';
            this.ctx.lineWidth = 2;
            this.ctx.setLineDash([5, 5]);
            this.ctx.strokeRect(x, y, width, height);
            this.ctx.setLineDash([]);
        }
    }

    loadFloorplan(planId) {
        const plan = this.floorplans.find(p => p.id === planId);
        if (!plan) return;
        
        this.currentFloorplan = JSON.parse(JSON.stringify(plan));
        this.placedFurniture = [];
        this.renderPlacedFurniture();
        this.redrawFloorplan();
    }

    redrawFloorplan() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.drawGrid();
        
        if (this.currentFloorplan) {
            this.currentFloorplan.rooms.forEach(room => {
                this.drawRoom(room);
            });
        }
    }

    drawRoom(room) {
        const color = this.getRoomColor(room.type);
        
        this.ctx.fillStyle = color;
        this.ctx.globalAlpha = 0.3;
        this.ctx.fillRect(room.x, room.y, room.width, room.height);
        this.ctx.globalAlpha = 1;
        
        this.ctx.strokeStyle = '#333';
        this.ctx.lineWidth = 3;
        this.ctx.strokeRect(room.x, room.y, room.width, room.height);
        
        this.ctx.fillStyle = '#333';
        this.ctx.font = 'bold 14px Microsoft YaHei';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(room.name, room.x + room.width / 2, room.y + room.height / 2);
    }

    getRoomColor(type) {
        const colors = {
            living: '#4CAF50',
            bedroom: '#2196F3',
            kitchen: '#FF9800',
            bathroom: '#9C27B0',
            dining: '#FF5722',
            study: '#607D8B'
        };
        return colors[type] || '#9E9E9E';
    }

    drawGrid() {
        this.ctx.strokeStyle = '#e0e0e0';
        this.ctx.lineWidth = 1;
        
        const gridSize = 20;
        
        for (let x = 0; x <= this.canvas.width; x += gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.canvas.height);
            this.ctx.stroke();
        }
        
        for (let y = 0; y <= this.canvas.height; y += gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.canvas.width, y);
            this.ctx.stroke();
        }
    }

    clearCanvas() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.placedFurniture = [];
        this.renderPlacedFurniture();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new RoomDesigner();
});
