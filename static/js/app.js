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
            isPanning: false,
            previousMousePosition: { x: 0, y: 0 },
            cameraDistance: 15,
            cameraRotationX: Math.PI / 4,
            cameraRotationY: Math.PI / 4,
            cameraTarget: new THREE.Vector3(0, 2, 0),
            selectedFurniture: null,
            furnitureMeshes: [],
            moveSpeed: 0.5,
            isMovingFurniture: false,
            movingFurniture: null,
            currentRoomIndex: null,
            isSingleRoomView: false,
            rooms: [],
            furnitureData: null,
            draggingFurniture3D: null,
            isDraggingFrom3DPanel: false,
            dragStartX: 0,
            dragStartY: 0,
            dragThreshold: 5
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

        const moveForwardBtn = document.getElementById('moveForwardBtn');
        const moveBackwardBtn = document.getElementById('moveBackwardBtn');
        const moveLeftBtn = document.getElementById('moveLeftBtn');
        const moveRightBtn = document.getElementById('moveRightBtn');
        const moveUpBtn = document.getElementById('moveUpBtn');
        const moveDownBtn = document.getElementById('moveDownBtn');

        if (moveForwardBtn) {
            moveForwardBtn.addEventListener('click', () => {
                this.moveCamera('forward', 1);
            });
        }

        if (moveBackwardBtn) {
            moveBackwardBtn.addEventListener('click', () => {
                this.moveCamera('backward', 1);
            });
        }

        if (moveLeftBtn) {
            moveLeftBtn.addEventListener('click', () => {
                this.moveCamera('left', 1);
            });
        }

        if (moveRightBtn) {
            moveRightBtn.addEventListener('click', () => {
                this.moveCamera('right', 1);
            });
        }

        if (moveUpBtn) {
            moveUpBtn.addEventListener('click', () => {
                this.moveCamera('up', 1);
            });
        }

        if (moveDownBtn) {
            moveDownBtn.addEventListener('click', () => {
                this.moveCamera('down', 1);
            });
        }

        const deleteFurnitureBtn = document.getElementById('deleteFurnitureBtn');
        const duplicateFurnitureBtn = document.getElementById('duplicateFurnitureBtn');

        if (deleteFurnitureBtn) {
            deleteFurnitureBtn.addEventListener('click', () => {
                this.deleteSelectedFurniture();
            });
        }

        if (duplicateFurnitureBtn) {
            duplicateFurnitureBtn.addEventListener('click', () => {
                this.duplicateSelectedFurniture();
            });
        }

        const elevationSlider = document.getElementById('elevationSlider');
        if (elevationSlider) {
            elevationSlider.addEventListener('input', (e) => {
                this.updateFurnitureElevation(parseFloat(e.target.value));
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

    async show3DView(roomIndex = null) {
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
            const requestBody = {
                floorplan: this.currentFloorplan,
                furniture: this.placedFurniture
            };
            
            if (roomIndex !== null) {
                requestBody.roomIndex = roomIndex;
            }

            const response = await fetch('/api/3d-view', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestBody)
            });

            const result = await response.json();

            if (result.success) {
                this.view3D.isSingleRoomView = result.isSingleRoom;
                this.view3D.currentRoomIndex = result.roomIndex;
                this.view3D.rooms = result.rooms;
                this.view3D.furnitureData = result.furniture;
                
                this.init3DScene(result);
                
                if (result.isSingleRoom) {
                    this.updateRoomInfoDisplay(result.roomName);
                } else {
                    this.hideRoomInfoDisplay();
                }
                
                this.render3DFurniturePanel('all');
                this.setup3DFurniturePanelListeners();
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
        rooms.forEach((room, index) => {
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
            floor.userData = { 
                type: 'floor', 
                name: room.name,
                roomIndex: index,
                roomId: room.id,
                roomWidth: room.width,
                roomDepth: room.depth,
                roomX: room.x,
                roomZ: room.z
            };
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

        const wallThickness = 0.15;
        const roomCenterX = room.x + room.width / 2;
        const roomCenterZ = room.z + room.depth / 2;

        const backWall = new THREE.Mesh(
            new THREE.BoxGeometry(room.width, wallHeight, wallThickness),
            wallMaterial
        );
        backWall.position.set(roomCenterX, wallHeight / 2, room.z);
        backWall.castShadow = true;
        backWall.receiveShadow = true;
        this.view3D.scene.add(backWall);

        const frontWall = new THREE.Mesh(
            new THREE.BoxGeometry(room.width, wallHeight, wallThickness),
            wallMaterial
        );
        frontWall.position.set(roomCenterX, wallHeight / 2, room.z + room.depth);
        frontWall.castShadow = true;
        frontWall.receiveShadow = true;
        this.view3D.scene.add(frontWall);

        const leftWall = new THREE.Mesh(
            new THREE.BoxGeometry(wallThickness, wallHeight, room.depth),
            wallMaterial
        );
        leftWall.position.set(room.x, wallHeight / 2, roomCenterZ);
        leftWall.castShadow = true;
        leftWall.receiveShadow = true;
        this.view3D.scene.add(leftWall);

        const rightWall = new THREE.Mesh(
            new THREE.BoxGeometry(wallThickness, wallHeight, room.depth),
            wallMaterial
        );
        rightWall.position.set(room.x + room.width, wallHeight / 2, roomCenterZ);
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
        const color = new THREE.Color(item.color);
        const baseMaterial = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.7,
            metalness: 0.1
        });

        const centerX = item.x + item.width / 2;
        const centerZ = item.z + item.depth / 2;
        const elevation = item.elevation || 0;

        const type = item.type || 'box';

        let mesh = null;

        switch (type) {
            case 'bed':
                mesh = this.create3DBed(item, centerX, centerZ, color);
                break;
            case 'sofa':
                mesh = this.create3DSofa(item, centerX, centerZ, color);
                break;
            case 'chair':
                mesh = this.create3DChair(item, centerX, centerZ, color);
                break;
            case 'table':
            case 'coffeetable':
            case 'diningtable':
                mesh = this.create3DTable(item, centerX, centerZ, color);
                break;
            case 'desk':
                mesh = this.create3DDesk(item, centerX, centerZ, color);
                break;
            case 'wardrobe':
                mesh = this.create3DWardrobe(item, centerX, centerZ, color);
                break;
            case 'bookshelf':
                mesh = this.create3DBookshelf(item, centerX, centerZ, color);
                break;
            case 'cabinet':
                mesh = this.create3DCabinet(item, centerX, centerZ, color);
                break;
            case 'refrigerator':
                mesh = this.create3DRefrigerator(item, centerX, centerZ);
                break;
            case 'bathtub':
                mesh = this.create3DBathtub(item, centerX, centerZ);
                break;
            case 'toilet':
                mesh = this.create3DToilet(item, centerX, centerZ);
                break;
            case 'sink':
                mesh = this.create3DSink(item, centerX, centerZ);
                break;
            case 'counter':
                mesh = this.create3DCounter(item, centerX, centerZ, color);
                break;
            case 'plant':
                mesh = this.create3DPlant(item, centerX, centerZ, color);
                break;
            case 'mirror':
                mesh = this.create3DMirror(item, centerX, centerZ, color);
                break;
            default:
                const defaultGeometry = new THREE.BoxGeometry(item.width, item.height, item.depth);
                const defaultMesh = new THREE.Mesh(defaultGeometry, baseMaterial);
                defaultMesh.position.set(centerX, item.height / 2, centerZ);
                defaultMesh.castShadow = true;
                defaultMesh.receiveShadow = true;
                defaultMesh.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
                mesh = defaultMesh;
                break;
        }

        if (mesh && elevation > 0) {
            mesh.position.y += elevation;
        }

        return mesh;
    }

    create3DBed(item, centerX, centerZ, color) {
        const group = new THREE.Group();
        
        const mattressMaterial = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.8
        });
        
        const mattressGeometry = new THREE.BoxGeometry(item.width * 0.95, item.height * 0.6, item.depth * 0.9);
        const mattress = new THREE.Mesh(mattressGeometry, mattressMaterial);
        mattress.position.y = item.height * 0.5;
        mattress.castShadow = true;
        group.add(mattress);
        
        const frameMaterial = new THREE.MeshStandardMaterial({
            color: 0x654321,
            roughness: 0.9
        });
        
        const frameHeight = item.height * 0.3;
        const frameGeometry = new THREE.BoxGeometry(item.width, frameHeight, item.depth);
        const frame = new THREE.Mesh(frameGeometry, frameMaterial);
        frame.position.y = frameHeight / 2;
        frame.castShadow = true;
        frame.receiveShadow = true;
        group.add(frame);
        
        const pillowMaterial = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.7
        });
        
        const pillowWidth = item.width * 0.3;
        const pillowHeight = item.height * 0.2;
        const pillowDepth = item.depth * 0.25;
        
        const pillow1Geometry = new THREE.BoxGeometry(pillowWidth, pillowHeight, pillowDepth);
        const pillow1 = new THREE.Mesh(pillow1Geometry, pillowMaterial);
        pillow1.position.set(-item.width * 0.25, item.height * 0.5 + pillowHeight / 2, -item.depth * 0.3);
        pillow1.castShadow = true;
        group.add(pillow1);
        
        const pillow2 = new THREE.Mesh(pillow1Geometry, pillowMaterial);
        pillow2.position.set(item.width * 0.25, item.height * 0.5 + pillowHeight / 2, -item.depth * 0.3);
        pillow2.castShadow = true;
        group.add(pillow2);
        
        group.position.set(centerX, 0, centerZ);
        group.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
        return group;
    }

    create3DSofa(item, centerX, centerZ, color) {
        const group = new THREE.Group();
        
        const sofaMaterial = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.8
        });
        
        const cushionGeometry = new THREE.BoxGeometry(item.width * 0.9, item.height * 0.4, item.depth * 0.6);
        const cushion = new THREE.Mesh(cushionGeometry, sofaMaterial);
        cushion.position.y = item.height * 0.4;
        cushion.castShadow = true;
        group.add(cushion);
        
        const backGeometry = new THREE.BoxGeometry(item.width * 0.9, item.height * 0.6, item.depth * 0.2);
        const back = new THREE.Mesh(backGeometry, sofaMaterial);
        back.position.y = item.height * 0.7;
        back.position.z = -item.depth * 0.25;
        back.castShadow = true;
        group.add(back);
        
        const legMaterial = new THREE.MeshStandardMaterial({
            color: 0x333333,
            roughness: 0.6
        });
        
        const legSize = Math.min(item.width, item.depth) * 0.05;
        const legHeight = item.height * 0.15;
        const legGeometry = new THREE.BoxGeometry(legSize, legHeight, legSize);
        
        const legPositions = [
            [-item.width * 0.35, -item.depth * 0.15],
            [item.width * 0.35, -item.depth * 0.15],
            [-item.width * 0.35, item.depth * 0.15],
            [item.width * 0.35, item.depth * 0.15]
        ];
        
        legPositions.forEach(pos => {
            const leg = new THREE.Mesh(legGeometry, legMaterial);
            leg.position.set(pos[0], legHeight / 2, pos[1]);
            leg.castShadow = true;
            group.add(leg);
        });
        
        const armMaterial = new THREE.MeshStandardMaterial({
            color: color.clone().multiplyScalar(0.9),
            roughness: 0.8
        });
        
        const armWidth = item.depth * 0.2;
        const armHeight = item.height * 0.6;
        const armDepth = item.depth * 0.5;
        const armGeometry = new THREE.BoxGeometry(armWidth, armHeight, armDepth);
        
        const leftArm = new THREE.Mesh(armGeometry, armMaterial);
        leftArm.position.set(-item.width * 0.4, armHeight / 2 + item.height * 0.15, 0);
        leftArm.castShadow = true;
        group.add(leftArm);
        
        const rightArm = new THREE.Mesh(armGeometry, armMaterial);
        rightArm.position.set(item.width * 0.4, armHeight / 2 + item.height * 0.15, 0);
        rightArm.castShadow = true;
        group.add(rightArm);
        
        group.position.set(centerX, 0, centerZ);
        group.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
        return group;
    }

    create3DChair(item, centerX, centerZ, color) {
        const group = new THREE.Group();
        
        const chairMaterial = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.8
        });
        
        const seatWidth = item.width * 0.8;
        const seatDepth = item.depth * 0.8;
        const seatHeight = item.height * 0.4;
        const seatGeometry = new THREE.BoxGeometry(seatWidth, seatHeight * 0.3, seatDepth);
        const seat = new THREE.Mesh(seatGeometry, chairMaterial);
        seat.position.y = seatHeight;
        seat.castShadow = true;
        group.add(seat);
        
        const backWidth = seatWidth;
        const backHeight = item.height * 0.5;
        const backDepth = item.depth * 0.1;
        const backGeometry = new THREE.BoxGeometry(backWidth, backHeight, backDepth);
        const back = new THREE.Mesh(backGeometry, chairMaterial);
        back.position.y = seatHeight + backHeight / 2;
        back.position.z = -seatDepth / 2 + backDepth / 2;
        back.castShadow = true;
        group.add(back);
        
        const legMaterial = new THREE.MeshStandardMaterial({
            color: 0x4a4a4a,
            roughness: 0.6
        });
        
        const legSize = Math.min(item.width, item.depth) * 0.08;
        const legGeometry = new THREE.CylinderGeometry(legSize / 2, legSize / 2, seatHeight, 8);
        
        const legPositions = [
            [-seatWidth * 0.35, -seatDepth * 0.35],
            [seatWidth * 0.35, -seatDepth * 0.35],
            [-seatWidth * 0.35, seatDepth * 0.35],
            [seatWidth * 0.35, seatDepth * 0.35]
        ];
        
        legPositions.forEach(pos => {
            const leg = new THREE.Mesh(legGeometry, legMaterial);
            leg.position.set(pos[0], seatHeight / 2, pos[1]);
            leg.castShadow = true;
            group.add(leg);
        });
        
        group.position.set(centerX, 0, centerZ);
        group.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
        return group;
    }

    create3DTable(item, centerX, centerZ, color) {
        const group = new THREE.Group();
        
        const tableMaterial = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.7
        });
        
        const topThickness = item.height * 0.2;
        const topGeometry = new THREE.BoxGeometry(item.width, topThickness, item.depth);
        const top = new THREE.Mesh(topGeometry, tableMaterial);
        top.position.y = item.height - topThickness / 2;
        top.castShadow = true;
        top.receiveShadow = true;
        group.add(top);
        
        const legMaterial = new THREE.MeshStandardMaterial({
            color: color.clone().multiplyScalar(0.8),
            roughness: 0.8
        });
        
        const legWidth = Math.min(item.width, item.depth) * 0.1;
        const legHeight = item.height * 0.8;
        const legGeometry = new THREE.BoxGeometry(legWidth, legHeight, legWidth);
        
        const legPositions = [
            [-item.width * 0.4, -item.depth * 0.4],
            [item.width * 0.4, -item.depth * 0.4],
            [-item.width * 0.4, item.depth * 0.4],
            [item.width * 0.4, item.depth * 0.4]
        ];
        
        legPositions.forEach(pos => {
            const leg = new THREE.Mesh(legGeometry, legMaterial);
            leg.position.set(pos[0], legHeight / 2, pos[1]);
            leg.castShadow = true;
            group.add(leg);
        });
        
        group.position.set(centerX, 0, centerZ);
        group.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
        return group;
    }

    create3DDesk(item, centerX, centerZ, color) {
        const group = new THREE.Group();
        
        const deskMaterial = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.7
        });
        
        const topThickness = item.height * 0.15;
        const topGeometry = new THREE.BoxGeometry(item.width, topThickness, item.depth);
        const top = new THREE.Mesh(topGeometry, deskMaterial);
        top.position.y = item.height - topThickness / 2;
        top.castShadow = true;
        top.receiveShadow = true;
        group.add(top);
        
        const sideMaterial = new THREE.MeshStandardMaterial({
            color: color.clone().multiplyScalar(0.9),
            roughness: 0.8
        });
        
        const sideWidth = item.width * 0.15;
        const sideHeight = item.height * 0.85;
        const sideDepth = item.depth * 0.9;
        const sideGeometry = new THREE.BoxGeometry(sideWidth, sideHeight, sideDepth);
        
        const leftSide = new THREE.Mesh(sideGeometry, sideMaterial);
        leftSide.position.set(-item.width * 0.42, sideHeight / 2, 0);
        leftSide.castShadow = true;
        group.add(leftSide);
        
        const rightSide = new THREE.Mesh(sideGeometry, sideMaterial);
        rightSide.position.set(item.width * 0.42, sideHeight / 2, 0);
        rightSide.castShadow = true;
        group.add(rightSide);
        
        const drawerMaterial = new THREE.MeshStandardMaterial({
            color: color.clone().multiplyScalar(0.85),
            roughness: 0.8
        });
        
        const drawerWidth = item.width * 0.6;
        const drawerHeight = sideHeight * 0.4;
        const drawerDepth = sideDepth * 0.4;
        const drawerGeometry = new THREE.BoxGeometry(drawerWidth, drawerHeight, drawerDepth);
        
        const drawer = new THREE.Mesh(drawerGeometry, drawerMaterial);
        drawer.position.set(0, sideHeight * 0.4, -sideDepth * 0.3);
        drawer.castShadow = true;
        group.add(drawer);
        
        const handleMaterial = new THREE.MeshStandardMaterial({
            color: 0x888888,
            roughness: 0.5,
            metalness: 0.5
        });
        
        const handleGeometry = new THREE.BoxGeometry(drawerWidth * 0.3, 0.05, 0.05);
        const handle = new THREE.Mesh(handleGeometry, handleMaterial);
        handle.position.set(0, sideHeight * 0.4, -sideDepth * 0.5);
        handle.castShadow = true;
        group.add(handle);
        
        group.position.set(centerX, 0, centerZ);
        group.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
        return group;
    }

    create3DWardrobe(item, centerX, centerZ, color) {
        const group = new THREE.Group();
        
        const wardrobeMaterial = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.7
        });
        
        const bodyGeometry = new THREE.BoxGeometry(item.width, item.height, item.depth);
        const body = new THREE.Mesh(bodyGeometry, wardrobeMaterial);
        body.position.y = item.height / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);
        
        const doorMaterial = new THREE.MeshStandardMaterial({
            color: color.clone().multiplyScalar(0.95),
            roughness: 0.8
        });
        
        const doorWidth = item.width * 0.47;
        const doorHeight = item.height * 0.95;
        const doorDepth = item.depth * 0.1;
        const doorGeometry = new THREE.BoxGeometry(doorWidth, doorHeight, doorDepth);
        
        const leftDoor = new THREE.Mesh(doorGeometry, doorMaterial);
        leftDoor.position.set(-item.width * 0.24, item.height / 2, item.depth / 2 + doorDepth / 2);
        leftDoor.castShadow = true;
        group.add(leftDoor);
        
        const rightDoor = new THREE.Mesh(doorGeometry, doorMaterial);
        rightDoor.position.set(item.width * 0.24, item.height / 2, item.depth / 2 + doorDepth / 2);
        rightDoor.castShadow = true;
        group.add(rightDoor);
        
        const handleMaterial = new THREE.MeshStandardMaterial({
            color: 0x888888,
            roughness: 0.5,
            metalness: 0.5
        });
        
        const handleGeometry = new THREE.CylinderGeometry(0.03, 0.03, 0.1, 8);
        
        const leftHandle = new THREE.Mesh(handleGeometry, handleMaterial);
        leftHandle.position.set(-item.width * 0.02, item.height / 2, item.depth / 2 + doorDepth + 0.05);
        leftHandle.rotation.x = Math.PI / 2;
        leftHandle.castShadow = true;
        group.add(leftHandle);
        
        const rightHandle = new THREE.Mesh(handleGeometry, handleMaterial);
        rightHandle.position.set(item.width * 0.02, item.height / 2, item.depth / 2 + doorDepth + 0.05);
        rightHandle.rotation.x = Math.PI / 2;
        rightHandle.castShadow = true;
        group.add(rightHandle);
        
        group.position.set(centerX, 0, centerZ);
        group.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
        return group;
    }

    create3DBookshelf(item, centerX, centerZ, color) {
        const group = new THREE.Group();
        
        const shelfMaterial = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.7
        });
        
        const sideGeometry = new THREE.BoxGeometry(item.width * 0.05, item.height, item.depth);
        
        const leftSide = new THREE.Mesh(sideGeometry, shelfMaterial);
        leftSide.position.set(-item.width * 0.47, item.height / 2, 0);
        leftSide.castShadow = true;
        group.add(leftSide);
        
        const rightSide = new THREE.Mesh(sideGeometry, shelfMaterial);
        rightSide.position.set(item.width * 0.47, item.height / 2, 0);
        rightSide.castShadow = true;
        group.add(rightSide);
        
        const topGeometry = new THREE.BoxGeometry(item.width, item.height * 0.05, item.depth);
        const top = new THREE.Mesh(topGeometry, shelfMaterial);
        top.position.y = item.height - item.height * 0.025;
        top.castShadow = true;
        group.add(top);
        
        const bottomGeometry = new THREE.BoxGeometry(item.width, item.height * 0.08, item.depth);
        const bottom = new THREE.Mesh(bottomGeometry, shelfMaterial);
        bottom.position.y = item.height * 0.04;
        bottom.castShadow = true;
        bottom.receiveShadow = true;
        group.add(bottom);
        
        const shelfGeometry = new THREE.BoxGeometry(item.width * 0.9, item.height * 0.03, item.depth * 0.9);
        const shelfCount = 4;
        const shelfSpacing = (item.height * 0.8) / (shelfCount + 1);
        
        for (let i = 1; i <= shelfCount; i++) {
            const shelf = new THREE.Mesh(shelfGeometry, shelfMaterial);
            shelf.position.y = item.height * 0.1 + i * shelfSpacing;
            shelf.castShadow = true;
            group.add(shelf);
        }
        
        const bookColors = [0x8B4513, 0x4169E1, 0x228B22, 0x8B0000, 0xDAA520, 0x4B0082];
        
        for (let shelfIdx = 0; shelfIdx < shelfCount; shelfIdx++) {
            const shelfY = item.height * 0.1 + (shelfIdx + 1) * shelfSpacing;
            const bookCount = Math.floor(Math.random() * 4) + 3;
            
            for (let b = 0; b < bookCount; b++) {
                const bookWidth = item.width * 0.08;
                const bookHeight = item.height * 0.15 + Math.random() * 0.05;
                const bookDepth = item.depth * 0.5 + Math.random() * 0.2;
                
                const bookMaterial = new THREE.MeshStandardMaterial({
                    color: bookColors[Math.floor(Math.random() * bookColors.length)],
                    roughness: 0.8
                });
                
                const bookGeometry = new THREE.BoxGeometry(bookWidth, bookHeight, bookDepth);
                const book = new THREE.Mesh(bookGeometry, bookMaterial);
                book.position.set(
                    -item.width * 0.3 + b * (item.width * 0.8) / bookCount,
                    shelfY + bookHeight / 2,
                    (Math.random() - 0.5) * item.depth * 0.2
                );
                book.castShadow = true;
                group.add(book);
            }
        }
        
        group.position.set(centerX, 0, centerZ);
        group.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
        return group;
    }

    create3DCabinet(item, centerX, centerZ, color) {
        const group = new THREE.Group();
        
        const cabinetMaterial = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.7
        });
        
        const bodyGeometry = new THREE.BoxGeometry(item.width, item.height, item.depth);
        const body = new THREE.Mesh(bodyGeometry, cabinetMaterial);
        body.position.y = item.height / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);
        
        const topMaterial = new THREE.MeshStandardMaterial({
            color: color.clone().multiplyScalar(0.9),
            roughness: 0.6
        });
        
        const topGeometry = new THREE.BoxGeometry(item.width * 1.05, item.height * 0.08, item.depth * 1.05);
        const top = new THREE.Mesh(topGeometry, topMaterial);
        top.position.y = item.height - item.height * 0.04;
        top.castShadow = true;
        group.add(top);
        
        const drawerMaterial = new THREE.MeshStandardMaterial({
            color: color.clone().multiplyScalar(0.95),
            roughness: 0.8
        });
        
        const drawerCount = 3;
        const drawerHeight = (item.height * 0.85) / drawerCount;
        
        for (let i = 0; i < drawerCount; i++) {
            const drawerGeometry = new THREE.BoxGeometry(item.width * 0.95, drawerHeight * 0.9, item.depth * 0.4);
            const drawer = new THREE.Mesh(drawerGeometry, drawerMaterial);
            drawer.position.set(0, drawerHeight * i + drawerHeight / 2 + item.height * 0.05, item.depth * 0.2);
            drawer.castShadow = true;
            group.add(drawer);
            
            const handleMaterial = new THREE.MeshStandardMaterial({
                color: 0x888888,
                roughness: 0.5,
                metalness: 0.5
            });
            
            const handleGeometry = new THREE.BoxGeometry(item.width * 0.2, 0.05, 0.05);
            const handle = new THREE.Mesh(handleGeometry, handleMaterial);
            handle.position.set(0, drawerHeight * i + drawerHeight / 2 + item.height * 0.05, item.depth * 0.45);
            handle.castShadow = true;
            group.add(handle);
        }
        
        group.position.set(centerX, 0, centerZ);
        group.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
        return group;
    }

    create3DRefrigerator(item, centerX, centerZ) {
        const group = new THREE.Group();
        
        const fridgeMaterial = new THREE.MeshStandardMaterial({
            color: 0xe8e8e8,
            roughness: 0.4,
            metalness: 0.3
        });
        
        const bodyGeometry = new THREE.BoxGeometry(item.width, item.height, item.depth);
        const body = new THREE.Mesh(bodyGeometry, fridgeMaterial);
        body.position.y = item.height / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);
        
        const doorMaterial = new THREE.MeshStandardMaterial({
            color: 0xf0f0f0,
            roughness: 0.3,
            metalness: 0.4
        });
        
        const upperDoorHeight = item.height * 0.35;
        const upperDoorGeometry = new THREE.BoxGeometry(item.width * 0.95, upperDoorHeight, item.depth * 0.1);
        const upperDoor = new THREE.Mesh(upperDoorGeometry, doorMaterial);
        upperDoor.position.y = item.height * 0.675;
        upperDoor.position.z = item.depth / 2 + item.depth * 0.05;
        upperDoor.castShadow = true;
        group.add(upperDoor);
        
        const lowerDoorHeight = item.height * 0.55;
        const lowerDoorGeometry = new THREE.BoxGeometry(item.width * 0.95, lowerDoorHeight, item.depth * 0.1);
        const lowerDoor = new THREE.Mesh(lowerDoorGeometry, doorMaterial);
        lowerDoor.position.y = lowerDoorHeight / 2;
        lowerDoor.position.z = item.depth / 2 + item.depth * 0.05;
        lowerDoor.castShadow = true;
        group.add(lowerDoor);
        
        const handleMaterial = new THREE.MeshStandardMaterial({
            color: 0xaaaaaa,
            roughness: 0.3,
            metalness: 0.6
        });
        
        const handleWidth = item.width * 0.08;
        const handleHeight = item.height * 0.02;
        const handleDepth = item.depth * 0.08;
        const handleGeometry = new THREE.BoxGeometry(handleWidth, handleHeight, handleDepth);
        
        const upperHandle = new THREE.Mesh(handleGeometry, handleMaterial);
        upperHandle.position.set(-item.width * 0.35, item.height * 0.675, item.depth / 2 + item.depth * 0.1);
        upperHandle.castShadow = true;
        group.add(upperHandle);
        
        const lowerHandle = new THREE.Mesh(handleGeometry, handleMaterial);
        lowerHandle.position.set(-item.width * 0.35, lowerDoorHeight / 2, item.depth / 2 + item.depth * 0.1);
        lowerHandle.castShadow = true;
        group.add(lowerHandle);
        
        group.position.set(centerX, 0, centerZ);
        group.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
        return group;
    }

    create3DBathtub(item, centerX, centerZ) {
        const group = new THREE.Group();
        
        const tubMaterial = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.3,
            metalness: 0.1
        });
        
        const outerGeometry = new THREE.BoxGeometry(item.width, item.height, item.depth);
        const outer = new THREE.Mesh(outerGeometry, tubMaterial);
        outer.position.y = item.height / 2;
        outer.castShadow = true;
        outer.receiveShadow = true;
        group.add(outer);
        
        const innerMaterial = new THREE.MeshStandardMaterial({
            color: 0xe8e8e8,
            roughness: 0.2,
            metalness: 0.1
        });
        
        const innerGeometry = new THREE.BoxGeometry(item.width * 0.85, item.height * 0.5, item.depth * 0.85);
        const inner = new THREE.Mesh(innerGeometry, innerMaterial);
        inner.position.y = item.height * 0.35;
        group.add(inner);
        
        const rimMaterial = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.3,
            metalness: 0.1
        });
        
        const rimWidth = (item.width - item.width * 0.85) / 2;
        const rimDepth = (item.depth - item.depth * 0.85) / 2;
        const rimHeight = item.height * 0.2;
        
        const rimFrontGeometry = new THREE.BoxGeometry(item.width, rimHeight, rimDepth);
        const rimFront = new THREE.Mesh(rimFrontGeometry, rimMaterial);
        rimFront.position.set(0, item.height - rimHeight / 2, item.depth * 0.425);
        rimFront.castShadow = true;
        group.add(rimFront);
        
        const rimBackGeometry = new THREE.BoxGeometry(item.width, rimHeight, rimDepth);
        const rimBack = new THREE.Mesh(rimBackGeometry, rimMaterial);
        rimBack.position.set(0, item.height - rimHeight / 2, -item.depth * 0.425);
        rimBack.castShadow = true;
        group.add(rimBack);
        
        const rimLeftGeometry = new THREE.BoxGeometry(rimWidth, rimHeight, item.depth * 0.85);
        const rimLeft = new THREE.Mesh(rimLeftGeometry, rimMaterial);
        rimLeft.position.set(-item.width * 0.425, item.height - rimHeight / 2, 0);
        rimLeft.castShadow = true;
        group.add(rimLeft);
        
        const rimRightGeometry = new THREE.BoxGeometry(rimWidth, rimHeight, item.depth * 0.85);
        const rimRight = new THREE.Mesh(rimRightGeometry, rimMaterial);
        rimRight.position.set(item.width * 0.425, item.height - rimHeight / 2, 0);
        rimRight.castShadow = true;
        group.add(rimRight);
        
        group.position.set(centerX, 0, centerZ);
        group.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
        return group;
    }

    create3DToilet(item, centerX, centerZ) {
        const group = new THREE.Group();
        
        const toiletMaterial = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.3,
            metalness: 0.1
        });
        
        const tankGeometry = new THREE.BoxGeometry(item.width * 0.6, item.height * 0.6, item.depth * 0.4);
        const tank = new THREE.Mesh(tankGeometry, toiletMaterial);
        tank.position.y = item.height * 0.7;
        tank.position.z = -item.depth * 0.3;
        tank.castShadow = true;
        group.add(tank);
        
        const seatMaterial = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.3,
            metalness: 0.1
        });
        
        const seatGeometry = new THREE.CylinderGeometry(item.width * 0.35, item.width * 0.35, item.height * 0.3, 16);
        const seat = new THREE.Mesh(seatGeometry, seatMaterial);
        seat.position.y = item.height * 0.25;
        seat.castShadow = true;
        group.add(seat);
        
        const baseGeometry = new THREE.BoxGeometry(item.width * 0.4, item.height * 0.2, item.depth * 0.4);
        const base = new THREE.Mesh(baseGeometry, toiletMaterial);
        base.position.y = item.height * 0.1;
        base.position.z = item.depth * 0.1;
        base.castShadow = true;
        base.receiveShadow = true;
        group.add(base);
        
        const lidMaterial = new THREE.MeshStandardMaterial({
            color: 0xf5f5f5,
            roughness: 0.4
        });
        
        const lidGeometry = new THREE.CylinderGeometry(item.width * 0.38, item.width * 0.38, item.height * 0.05, 16);
        const lid = new THREE.Mesh(lidGeometry, lidMaterial);
        lid.position.y = item.height * 0.42;
        lid.castShadow = true;
        group.add(lid);
        
        group.position.set(centerX, 0, centerZ);
        group.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
        return group;
    }

    create3DSink(item, centerX, centerZ) {
        const group = new THREE.Group();
        
        const counterMaterial = new THREE.MeshStandardMaterial({
            color: 0xdddddd,
            roughness: 0.5,
            metalness: 0.2
        });
        
        const counterGeometry = new THREE.BoxGeometry(item.width, item.height * 0.15, item.depth);
        const counter = new THREE.Mesh(counterGeometry, counterMaterial);
        counter.position.y = item.height - item.height * 0.075;
        counter.castShadow = true;
        counter.receiveShadow = true;
        group.add(counter);
        
        const sinkMaterial = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.3,
            metalness: 0.1
        });
        
        const sinkWidth = item.width * 0.5;
        const sinkDepth = item.depth * 0.5;
        const sinkHeight = item.height * 0.3;
        
        const sinkOuterGeometry = new THREE.BoxGeometry(sinkWidth, sinkHeight, sinkDepth);
        const sinkOuter = new THREE.Mesh(sinkOuterGeometry, sinkMaterial);
        sinkOuter.position.y = item.height * 0.4;
        sinkOuter.castShadow = true;
        group.add(sinkOuter);
        
        const sinkInnerGeometry = new THREE.BoxGeometry(sinkWidth * 0.85, sinkHeight * 0.7, sinkDepth * 0.85);
        const sinkInnerMaterial = new THREE.MeshStandardMaterial({
            color: 0xe8e8e8,
            roughness: 0.2
        });
        const sinkInner = new THREE.Mesh(sinkInnerGeometry, sinkInnerMaterial);
        sinkInner.position.y = item.height * 0.35;
        group.add(sinkInner);
        
        const faucetMaterial = new THREE.MeshStandardMaterial({
            color: 0xcccccc,
            roughness: 0.3,
            metalness: 0.7
        });
        
        const faucetBaseGeometry = new THREE.CylinderGeometry(item.width * 0.04, item.width * 0.05, item.height * 0.08, 8);
        const faucetBase = new THREE.Mesh(faucetBaseGeometry, faucetMaterial);
        faucetBase.position.y = item.height - item.height * 0.04;
        faucetBase.position.z = -sinkDepth / 2;
        faucetBase.castShadow = true;
        group.add(faucetBase);
        
        const faucetNeckGeometry = new THREE.CylinderGeometry(item.width * 0.02, item.width * 0.04, item.height * 0.15, 8);
        const faucetNeck = new THREE.Mesh(faucetNeckGeometry, faucetMaterial);
        faucetNeck.position.y = item.height + item.height * 0.035;
        faucetNeck.position.z = -sinkDepth / 2;
        faucetNeck.castShadow = true;
        group.add(faucetNeck);
        
        const baseMaterial = new THREE.MeshStandardMaterial({
            color: 0xaaaaaa,
            roughness: 0.6
        });
        
        const baseGeometry = new THREE.BoxGeometry(item.width * 0.9, item.height * 0.85, item.depth * 0.5);
        const base = new THREE.Mesh(baseGeometry, baseMaterial);
        base.position.y = item.height * 0.425;
        base.castShadow = true;
        base.receiveShadow = true;
        group.add(base);
        
        const doorMaterial = new THREE.MeshStandardMaterial({
            color: 0x999999,
            roughness: 0.6
        });
        
        const doorGeometry = new THREE.BoxGeometry(item.width * 0.44, item.height * 0.75, item.depth * 0.1);
        
        const leftDoor = new THREE.Mesh(doorGeometry, doorMaterial);
        leftDoor.position.set(-item.width * 0.23, item.height * 0.425, item.depth * 0.25);
        leftDoor.castShadow = true;
        group.add(leftDoor);
        
        const rightDoor = new THREE.Mesh(doorGeometry, doorMaterial);
        rightDoor.position.set(item.width * 0.23, item.height * 0.425, item.depth * 0.25);
        rightDoor.castShadow = true;
        group.add(rightDoor);
        
        group.position.set(centerX, 0, centerZ);
        group.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
        return group;
    }

    create3DCounter(item, centerX, centerZ, color) {
        const group = new THREE.Group();
        
        const counterMaterial = new THREE.MeshStandardMaterial({
            color: 0xeeeeee,
            roughness: 0.3,
            metalness: 0.2
        });
        
        const topGeometry = new THREE.BoxGeometry(item.width, item.height * 0.1, item.depth);
        const top = new THREE.Mesh(topGeometry, counterMaterial);
        top.position.y = item.height - item.height * 0.05;
        top.castShadow = true;
        top.receiveShadow = true;
        group.add(top);
        
        const baseMaterial = new THREE.MeshStandardMaterial({
            color: 0xcccccc,
            roughness: 0.6
        });
        
        const baseGeometry = new THREE.BoxGeometry(item.width, item.height * 0.9, item.depth);
        const base = new THREE.Mesh(baseGeometry, baseMaterial);
        base.position.y = item.height * 0.45;
        base.castShadow = true;
        base.receiveShadow = true;
        group.add(base);
        
        group.position.set(centerX, 0, centerZ);
        group.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
        return group;
    }

    create3DPlant(item, centerX, centerZ, color) {
        const group = new THREE.Group();
        
        const potMaterial = new THREE.MeshStandardMaterial({
            color: 0x8B4513,
            roughness: 0.8
        });
        
        const potTopRadius = item.width * 0.3;
        const potBottomRadius = item.width * 0.25;
        const potHeight = item.height * 0.3;
        const potGeometry = new THREE.CylinderGeometry(potTopRadius, potBottomRadius, potHeight, 16);
        const pot = new THREE.Mesh(potGeometry, potMaterial);
        pot.position.y = potHeight / 2;
        pot.castShadow = true;
        group.add(pot);
        
        const soilMaterial = new THREE.MeshStandardMaterial({
            color: 0x3d2817,
            roughness: 0.9
        });
        
        const soilGeometry = new THREE.CylinderGeometry(potTopRadius * 0.9, potTopRadius * 0.9, potHeight * 0.2, 16);
        const soil = new THREE.Mesh(soilGeometry, soilMaterial);
        soil.position.y = potHeight * 0.6;
        group.add(soil);
        
        const foliageMaterial = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.8
        });
        
        const foliageCount = 5;
        const foliageBaseY = potHeight;
        
        for (let i = 0; i < foliageCount; i++) {
            const foliageSize = item.width * (0.2 + Math.random() * 0.15);
            const foliageGeometry = new THREE.SphereGeometry(foliageSize, 8, 6);
            const foliage = new THREE.Mesh(foliageGeometry, foliageMaterial);
            
            const angle = (i / foliageCount) * Math.PI * 2;
            const radius = item.width * (0.1 + Math.random() * 0.1);
            
            foliage.position.set(
                Math.cos(angle) * radius,
                foliageBaseY + foliageSize + Math.random() * item.height * 0.3,
                Math.sin(angle) * radius
            );
            foliage.castShadow = true;
            group.add(foliage);
        }
        
        const stemMaterial = new THREE.MeshStandardMaterial({
            color: 0x228B22,
            roughness: 0.8
        });
        
        for (let i = 0; i < 3; i++) {
            const stemHeight = item.height * (0.4 + Math.random() * 0.3);
            const stemGeometry = new THREE.CylinderGeometry(item.width * 0.03, item.width * 0.02, stemHeight, 6);
            const stem = new THREE.Mesh(stemGeometry, stemMaterial);
            stem.position.set(
                (Math.random() - 0.5) * item.width * 0.2,
                potHeight + stemHeight / 2,
                (Math.random() - 0.5) * item.width * 0.2
            );
            stem.castShadow = true;
            group.add(stem);
        }
        
        group.position.set(centerX, 0, centerZ);
        group.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
        return group;
    }

    create3DMirror(item, centerX, centerZ, color) {
        const group = new THREE.Group();
        
        const frameMaterial = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.5,
            metalness: 0.5
        });
        
        const frameWidth = item.width * 0.08;
        const frameThickness = item.depth * 0.2;
        
        const frameTopGeometry = new THREE.BoxGeometry(item.width, frameWidth, frameThickness);
        const frameTop = new THREE.Mesh(frameTopGeometry, frameMaterial);
        frameTop.position.y = item.height - frameWidth / 2;
        frameTop.castShadow = true;
        group.add(frameTop);
        
        const frameBottomGeometry = new THREE.BoxGeometry(item.width, frameWidth, frameThickness);
        const frameBottom = new THREE.Mesh(frameBottomGeometry, frameMaterial);
        frameBottom.position.y = frameWidth / 2;
        frameBottom.castShadow = true;
        group.add(frameBottom);
        
        const frameLeftGeometry = new THREE.BoxGeometry(frameWidth, item.height - frameWidth * 2, frameThickness);
        const frameLeft = new THREE.Mesh(frameLeftGeometry, frameMaterial);
        frameLeft.position.set(-item.width / 2 + frameWidth / 2, item.height / 2, 0);
        frameLeft.castShadow = true;
        group.add(frameLeft);
        
        const frameRightGeometry = new THREE.BoxGeometry(frameWidth, item.height - frameWidth * 2, frameThickness);
        const frameRight = new THREE.Mesh(frameRightGeometry, frameMaterial);
        frameRight.position.set(item.width / 2 - frameWidth / 2, item.height / 2, 0);
        frameRight.castShadow = true;
        group.add(frameRight);
        
        const mirrorMaterial = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.1,
            metalness: 0.9
        });
        
        const mirrorGeometry = new THREE.PlaneGeometry(item.width - frameWidth * 2, item.height - frameWidth * 2);
        const mirror = new THREE.Mesh(mirrorGeometry, mirrorMaterial);
        mirror.position.y = item.height / 2;
        mirror.position.z = frameThickness / 2;
        mirror.castShadow = true;
        group.add(mirror);
        
        group.position.set(centerX, 0, centerZ);
        group.userData = { type: 'furniture', name: item.name, furnitureUid: item.uid };
        return group;
    }

    add3DFloor() {
        const gridHelper = new THREE.GridHelper(50, 50, 0xaaaaaa, 0xdddddd);
        gridHelper.position.y = 0.01;
        this.view3D.scene.add(gridHelper);
    }

    setup3DMouseControls() {
        const canvas = this.view3D.renderer?.domElement;
        if (!canvas) return;

        this.view3D.dragThreshold = 5;
        this.view3D.isPreselecting = false;
        this.view3D.preselectedFurniture = null;
        this.view3D.clickStartX = 0;
        this.view3D.clickStartY = 0;

        canvas.addEventListener('mousedown', (e) => {
            if (e.button !== 0) {
                if (e.button === 1 || e.button === 2) {
                    this.view3D.isPanning = true;
                    this.view3D.previousMousePosition = {
                        x: e.clientX,
                        y: e.clientY
                    };
                }
                return;
            }

            this.view3D.clickStartX = e.clientX;
            this.view3D.clickStartY = e.clientY;

            const hitFurniture = this.getFurnitureAtMousePosition(e);

            if (hitFurniture) {
                this.view3D.isPreselecting = true;
                this.view3D.preselectedFurniture = hitFurniture;
                this.view3D.isDragging = false;
                this.view3D.isMovingFurniture = false;
            } else {
                this.view3D.isDragging = true;
                this.view3D.isPreselecting = false;
                this.view3D.preselectedFurniture = null;
            }

            this.view3D.previousMousePosition = {
                x: e.clientX,
                y: e.clientY
            };
        });

        canvas.addEventListener('mousemove', (e) => {
            if (this.view3D.isMovingFurniture && this.view3D.movingFurniture) {
                this.moveSelectedFurniture(e);
                this.view3D.previousMousePosition = {
                    x: e.clientX,
                    y: e.clientY
                };
                return;
            }

            const deltaX = e.clientX - this.view3D.clickStartX;
            const deltaY = e.clientY - this.view3D.clickStartY;
            const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

            if (this.view3D.isPreselecting && this.view3D.preselectedFurniture) {
                if (distance > this.view3D.dragThreshold) {
                    const uid = this.view3D.preselectedFurniture.uid;
                    
                    if (!this.view3D.selectedFurniture || this.view3D.selectedFurniture.uid !== uid) {
                        this.selectFurnitureByUid(uid);
                    }
                    
                    this.view3D.isMovingFurniture = true;
                    this.view3D.movingFurniture = this.view3D.selectedFurniture;
                    this.view3D.isPreselecting = false;
                }
                return;
            }
            
            if (this.view3D.isDragging) {
                const deltaXMove = e.clientX - this.view3D.previousMousePosition.x;
                const deltaYMove = e.clientY - this.view3D.previousMousePosition.y;

                this.view3D.cameraRotationY += deltaXMove * 0.01;
                this.view3D.cameraRotationX += deltaYMove * 0.01;

                this.view3D.cameraRotationX = Math.max(0.1, Math.min(Math.PI / 2 - 0.1, this.view3D.cameraRotationX));

                this.update3DCameraPosition();

                this.view3D.previousMousePosition = {
                    x: e.clientX,
                    y: e.clientY
                };
            } else if (this.view3D.isPanning) {
                const deltaXMove = e.clientX - this.view3D.previousMousePosition.x;
                const deltaYMove = e.clientY - this.view3D.previousMousePosition.y;

                this.moveCamera('right', deltaXMove * 0.01);
                this.moveCamera('down', deltaYMove * 0.01);

                this.view3D.previousMousePosition = {
                    x: e.clientX,
                    y: e.clientY
                };
            }
        });

        canvas.addEventListener('mouseup', (e) => {
            const deltaX = e.clientX - this.view3D.clickStartX;
            const deltaY = e.clientY - this.view3D.clickStartY;
            const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

            if (this.view3D.isPreselecting && this.view3D.preselectedFurniture && distance <= this.view3D.dragThreshold) {
                const uid = this.view3D.preselectedFurniture.uid;
                
                if (this.view3D.selectedFurniture && this.view3D.selectedFurniture.uid === uid) {
                    this.deselect3DFurniture();
                } else {
                    this.selectFurnitureByUid(uid);
                }
            } else if (distance <= this.view3D.dragThreshold) {
                if (!this.view3D.isPreselecting && !this.view3D.isMovingFurniture) {
                    if (!this.view3D.isSingleRoomView) {
                        const room = this.getRoomAtMousePosition(e);
                        if (room) {
                            this.enterRoomView(room.roomIndex, room.roomName);
                        } else {
                            this.select3DFurniture(e);
                        }
                    } else {
                        this.select3DFurniture(e);
                    }
                }
            }
            
            this.view3D.isDragging = false;
            this.view3D.isPanning = false;
            this.view3D.isMovingFurniture = false;
            this.view3D.isPreselecting = false;
            this.view3D.movingFurniture = null;
            this.view3D.preselectedFurniture = null;
        });

        canvas.addEventListener('mouseleave', () => {
            this.view3D.isDragging = false;
            this.view3D.isPanning = false;
            this.view3D.isMovingFurniture = false;
            this.view3D.isPreselecting = false;
            this.view3D.movingFurniture = null;
            this.view3D.preselectedFurniture = null;
        });

        canvas.addEventListener('contextmenu', (e) => {
            e.preventDefault();
        });

        canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            if (e.deltaY < 0) {
                this.zoom3DView('in');
            } else {
                this.zoom3DView('out');
            }
        });

        document.addEventListener('keydown', (e) => {
            this.handle3DKeydown(e);
        });
    }

    handle3DKeydown(e) {
        if (!this.view3D.isInitialized) return;
        
        const view3DModal = document.getElementById('view3DModal');
        if (view3DModal && view3DModal.style.display === 'none') return;
        
        const speed = this.view3D.moveSpeed;
        
        switch (e.key.toLowerCase()) {
            case 'w':
            case 'arrowup':
                this.moveCamera('forward', speed);
                break;
            case 's':
            case 'arrowdown':
                this.moveCamera('backward', speed);
                break;
            case 'a':
            case 'arrowleft':
                this.moveCamera('left', speed);
                break;
            case 'd':
            case 'arrowright':
                this.moveCamera('right', speed);
                break;
            case 'q':
                this.moveCamera('down', speed);
                break;
            case 'e':
                this.moveCamera('up', speed);
                break;
            case 'delete':
            case 'backspace':
                if (this.view3D.selectedFurniture) {
                    this.deleteSelectedFurniture();
                }
                break;
            case 'escape':
                this.deselect3DFurniture();
                break;
        }
    }

    getFurnitureAtMousePosition(e) {
        const canvas = this.view3D.renderer?.domElement;
        if (!canvas || !this.view3D.scene || !this.view3D.camera) return null;

        const rect = canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            -((e.clientY - rect.top) / rect.height) * 2 + 1
        );

        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.view3D.camera);

        const furnitureMeshes = [];
        this.view3D.scene.traverse((obj) => {
            if (obj.userData && obj.userData.type === 'furniture') {
                furnitureMeshes.push(obj);
                if (obj.type === 'Group') {
                    obj.children.forEach(child => {
                        furnitureMeshes.push(child);
                    });
                }
            }
        });

        const intersects = raycaster.intersectObjects(furnitureMeshes, true);

        if (intersects.length > 0) {
            let selectedObj = intersects[0].object;
            while (selectedObj.parent && !selectedObj.userData.furnitureUid) {
                selectedObj = selectedObj.parent;
            }
            
            if (selectedObj.userData.furnitureUid) {
                return { uid: selectedObj.userData.furnitureUid, mesh: selectedObj };
            }
        }
        
        return null;
    }

    select3DFurniture(e) {
        const canvas = this.view3D.renderer?.domElement;
        if (!canvas || !this.view3D.scene || !this.view3D.camera) return;

        const rect = canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            -((e.clientY - rect.top) / rect.height) * 2 + 1
        );

        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.view3D.camera);

        const furnitureMeshes = [];
        this.view3D.scene.traverse((obj) => {
            if (obj.userData && obj.userData.type === 'furniture') {
                furnitureMeshes.push(obj);
                if (obj.type === 'Group') {
                    obj.children.forEach(child => {
                        furnitureMeshes.push(child);
                    });
                }
            }
        });

        const intersects = raycaster.intersectObjects(furnitureMeshes, true);

        if (intersects.length > 0) {
            let selectedObj = intersects[0].object;
            while (selectedObj.parent && !selectedObj.userData.furnitureUid) {
                selectedObj = selectedObj.parent;
            }
            
            if (selectedObj.userData.furnitureUid) {
                this.selectFurnitureByUid(selectedObj.userData.furnitureUid);
            }
        } else {
            this.deselect3DFurniture();
        }
    }

    selectFurnitureByUid(uid) {
        this.deselect3DFurniture();
        
        let selectedMesh = null;
        let selectedData = null;
        
        this.view3D.scene.traverse((obj) => {
            if (obj.userData && obj.userData.furnitureUid === uid) {
                selectedMesh = obj;
            }
        });

        for (let i = 0; i < this.placedFurniture.length; i++) {
            if (this.placedFurniture[i].uid === uid) {
                selectedData = this.placedFurniture[i];
                break;
            }
        }

        if (selectedMesh && selectedData) {
            this.view3D.selectedFurniture = {
                uid: uid,
                mesh: selectedMesh,
                data: selectedData,
                originalMaterial: selectedMesh.material ? selectedMesh.material.clone() : null,
                originalEmissive: selectedMesh.material ? selectedMesh.material.emissive ? selectedMesh.material.emissive.clone() : null : null
            };

            const highlightMaterial = new THREE.MeshBasicMaterial({
                color: 0xffff00,
                wireframe: true,
                transparent: true,
                opacity: 0.5
            });

            if (selectedMesh.type === 'Group') {
                selectedMesh.children.forEach(child => {
                    if (child.material) {
                        child.userData.originalMaterial = child.material.clone();
                        child.material = child.material.clone();
                        child.material.emissive = new THREE.Color(0xffff00);
                        child.material.emissiveIntensity = 0.5;
                    }
                });
            } else if (selectedMesh.material) {
                selectedMesh.material = selectedMesh.material.clone();
                selectedMesh.material.emissive = new THREE.Color(0xffff00);
                selectedMesh.material.emissiveIntensity = 0.5;
            }

            const selectedFurnitureName = document.getElementById('selectedFurnitureName');
            if (selectedFurnitureName) {
                selectedFurnitureName.textContent = selectedData.name || '家具';
            }

            const deleteFurnitureBtn = document.getElementById('deleteFurnitureBtn');
            const duplicateFurnitureBtn = document.getElementById('duplicateFurnitureBtn');
            if (deleteFurnitureBtn) deleteFurnitureBtn.disabled = false;
            if (duplicateFurnitureBtn) duplicateFurnitureBtn.disabled = false;

            const furnitureControls = document.querySelector('.view-3d-furniture-controls');
            if (furnitureControls) {
                furnitureControls.style.display = 'block';
            }

            const elevationSlider = document.getElementById('elevationSlider');
            const elevationValue = document.getElementById('elevationValue');
            if (elevationSlider && elevationValue) {
                const elevation = selectedData.elevation || 0;
                elevationSlider.value = elevation;
                elevationValue.textContent = elevation.toFixed(1) + 'm';
            }
        }
    }

    deselect3DFurniture() {
        if (this.view3D.selectedFurniture) {
            const mesh = this.view3D.selectedFurniture.mesh;
            
            if (mesh.type === 'Group') {
                mesh.children.forEach(child => {
                    if (child.userData && child.userData.originalMaterial) {
                        child.material = child.userData.originalMaterial;
                        delete child.userData.originalMaterial;
                    }
                });
            } else if (this.view3D.selectedFurniture.originalMaterial) {
                mesh.material = this.view3D.selectedFurniture.originalMaterial;
            }

            this.view3D.selectedFurniture = null;
        }

        const selectedFurnitureName = document.getElementById('selectedFurnitureName');
        if (selectedFurnitureName) {
            selectedFurnitureName.textContent = '无';
        }

        const deleteFurnitureBtn = document.getElementById('deleteFurnitureBtn');
        const duplicateFurnitureBtn = document.getElementById('duplicateFurnitureBtn');
        if (deleteFurnitureBtn) deleteFurnitureBtn.disabled = true;
        if (duplicateFurnitureBtn) duplicateFurnitureBtn.disabled = true;

        const furnitureControls = document.querySelector('.view-3d-furniture-controls');
        if (furnitureControls) {
            furnitureControls.style.display = 'none';
        }
    }

    deleteSelectedFurniture() {
        if (!this.view3D.selectedFurniture) return;

        const uid = this.view3D.selectedFurniture.uid;
        const mesh = this.view3D.selectedFurniture.mesh;

        this.view3D.scene.remove(mesh);

        this.placedFurniture = this.placedFurniture.filter(f => f.uid !== uid);

        this.deselect3DFurniture();

        this.renderPlacedFurniture();
    }

    moveSelectedFurniture(e) {
        if (!this.view3D.selectedFurniture || !this.view3D.movingFurniture) return;

        const mesh = this.view3D.movingFurniture.mesh;
        const deltaX = e.clientX - this.view3D.previousMousePosition.x;
        const deltaY = e.clientY - this.view3D.previousMousePosition.y;

        const moveScale = 0.02;
        const camera = this.view3D.camera;

        const forward = new THREE.Vector3();
        forward.subVectors(this.view3D.cameraTarget, camera.position).normalize();
        forward.y = 0;
        forward.normalize();

        const right = new THREE.Vector3();
        right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

        mesh.position.add(right.multiplyScalar(deltaX * moveScale));
        mesh.position.add(forward.multiplyScalar(-deltaY * moveScale));

        this.updateFurniturePositionFrom3D(this.view3D.movingFurniture.uid, mesh.position);
    }

    updateFurniturePositionFrom3D(uid, position) {
        const furniture = this.placedFurniture.find(f => f.uid === uid);
        if (!furniture) return;

        const rooms = this.currentFloorplan ? this.currentFloorplan.rooms : [];
        if (rooms.length === 0) return;

        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;

        rooms.forEach(room => {
            minX = Math.min(minX, room.x);
            maxX = Math.max(maxX, room.x + room.width);
            minY = Math.min(minY, room.y);
            maxY = Math.max(maxY, room.y + room.height);
        });

        const centerX2D = (minX + maxX) / 2;
        const centerY2D = (minY + maxY) / 2;
        const scaleFactor = 10;

        furniture.x = centerX2D + position.x * scaleFactor;
        furniture.y = centerY2D + position.z * scaleFactor;

        this.renderPlacedFurniture();
    }

    update3DCameraPosition() {
        if (!this.view3D.camera) return;

        const x = this.view3D.cameraDistance * Math.sin(this.view3D.cameraRotationY) * Math.cos(this.view3D.cameraRotationX);
        const y = this.view3D.cameraDistance * Math.sin(this.view3D.cameraRotationX);
        const z = this.view3D.cameraDistance * Math.cos(this.view3D.cameraRotationY) * Math.cos(this.view3D.cameraRotationX);

        this.view3D.camera.position.set(
            x + this.view3D.cameraTarget.x,
            y + this.view3D.cameraTarget.y,
            z + this.view3D.cameraTarget.z
        );
        this.view3D.camera.lookAt(this.view3D.cameraTarget);
    }

    moveCamera(direction, amount = null) {
        if (!this.view3D.camera) return;
        
        const speed = amount || this.view3D.moveSpeed;
        const camera = this.view3D.camera;
        const target = this.view3D.cameraTarget;
        
        const forward = new THREE.Vector3();
        forward.subVectors(target, camera.position).normalize();
        forward.y = 0;
        forward.normalize();
        
        const right = new THREE.Vector3();
        right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
        
        const up = new THREE.Vector3(0, 1, 0);
        
        switch (direction) {
            case 'forward':
                target.add(forward.multiplyScalar(speed));
                camera.position.add(forward.multiplyScalar(speed));
                break;
            case 'backward':
                target.add(forward.multiplyScalar(-speed));
                camera.position.add(forward.multiplyScalar(-speed));
                break;
            case 'left':
                target.add(right.multiplyScalar(-speed));
                camera.position.add(right.multiplyScalar(-speed));
                break;
            case 'right':
                target.add(right.multiplyScalar(speed));
                camera.position.add(right.multiplyScalar(speed));
                break;
            case 'up':
                target.add(up.multiplyScalar(speed));
                camera.position.add(up.multiplyScalar(speed));
                break;
            case 'down':
                target.add(up.multiplyScalar(-speed));
                camera.position.add(up.multiplyScalar(-speed));
                break;
        }
        
        this.update3DCameraPosition();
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
        this.view3D.cameraTarget = new THREE.Vector3(0, 2, 0);
        this.deselect3DFurniture();
        this.update3DCameraPosition();
    }

    duplicateSelectedFurniture() {
        if (!this.view3D.selectedFurniture) return;

        const originalData = this.view3D.selectedFurniture.data;
        const originalMesh = this.view3D.selectedFurniture.mesh;

        const newData = {
            ...originalData,
            uid: Date.now(),
            x: originalData.x + 50,
            y: originalData.y + 50
        };

        this.placedFurniture.push(newData);
        this.renderPlacedFurniture();

        const color = new THREE.Color(newData.color);
        const centerX = originalMesh.position.x + 1;
        const centerZ = originalMesh.position.z + 1;

        const newMesh = this.create3DFurnitureMesh({
            ...newData,
            x: centerX - newData.width / 20,
            z: centerZ - newData.height / 20,
            width: newData.width * 0.1,
            height: newData.height * 0.1,
            depth: newData.depth
        });

        if (newMesh) {
            this.view3D.scene.add(newMesh);
        }

        this.selectFurnitureByUid(newData.uid);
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
        this.view3D.isSingleRoomView = false;
        this.view3D.currentRoomIndex = null;
        this.hideRoomInfoDisplay();
    }

    updateRoomInfoDisplay(roomName) {
        const roomInfoDisplay = document.getElementById('roomInfoDisplay');
        const currentRoomName = document.getElementById('currentRoomName');
        
        if (roomInfoDisplay) {
            roomInfoDisplay.style.display = 'flex';
        }
        if (currentRoomName) {
            currentRoomName.textContent = roomName || '房间';
        }
    }

    hideRoomInfoDisplay() {
        const roomInfoDisplay = document.getElementById('roomInfoDisplay');
        if (roomInfoDisplay) {
            roomInfoDisplay.style.display = 'none';
        }
    }

    getRoomAtMousePosition(e) {
        const canvas = this.view3D.renderer?.domElement;
        if (!canvas || !this.view3D.scene || !this.view3D.camera) return null;

        const rect = canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            -((e.clientY - rect.top) / rect.height) * 2 + 1
        );

        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.view3D.camera);

        const floorMeshes = [];
        this.view3D.scene.traverse((obj) => {
            if (obj.userData && obj.userData.type === 'floor') {
                floorMeshes.push(obj);
            }
        });

        const intersects = raycaster.intersectObjects(floorMeshes, false);

        if (intersects.length > 0) {
            const floor = intersects[0].object;
            return {
                roomIndex: floor.userData.roomIndex,
                roomName: floor.userData.name,
                roomX: floor.userData.roomX,
                roomZ: floor.userData.roomZ,
                roomWidth: floor.userData.roomWidth,
                roomDepth: floor.userData.roomDepth,
                mesh: floor
            };
        }

        return null;
    }

    async enterRoomView(roomIndex, roomName) {
        if (!this.currentFloorplan || !this.currentFloorplan.rooms || roomIndex >= this.currentFloorplan.rooms.length) {
            return;
        }

        this.deselect3DFurniture();
        
        await this.show3DView(roomIndex);
        
        if (this.view3D.camera && this.view3D.rooms && this.view3D.rooms.length > 0) {
            const room = this.view3D.rooms[0];
            
            const centerX = room.x + room.width / 2;
            const centerZ = room.z + room.depth / 2;
            
            this.view3D.cameraDistance = Math.max(room.width, room.depth) * 0.8;
            this.view3D.cameraRotationX = Math.PI / 6;
            this.view3D.cameraRotationY = Math.PI / 4;
            this.view3D.cameraTarget = new THREE.Vector3(centerX, 1.5, centerZ);
            this.update3DCameraPosition();
        }
    }

    async exitRoomView() {
        if (!this.view3D.isSingleRoomView) {
            return;
        }

        this.deselect3DFurniture();
        
        await this.show3DView(null);
        
        this.reset3DView();
    }

    render3DFurniturePanel(category) {
        const container = document.getElementById('furnitureItems3D');
        if (!container) return;
        
        container.innerHTML = '';

        const filteredFurniture = category === 'all' 
            ? this.furniture 
            : this.furniture.filter(f => f.category === category);

        filteredFurniture.forEach((item, index) => {
            this.create3DFurnitureSource(item, index);
        });
    }

    create3DFurnitureSource(item, index) {
        const container = document.getElementById('furnitureItems3D');
        if (!container) return;
        
        const sourceDiv = document.createElement('div');
        sourceDiv.className = 'furniture-source-3d';
        sourceDiv.dataset.furnitureId = item.id;
        sourceDiv.dataset.index = index;
        
        const previewDiv = document.createElement('div');
        previewDiv.className = 'furniture-preview-3d';
        previewDiv.style.backgroundColor = item.defaultColor;
        previewDiv.textContent = this.getFurnitureEmoji(item.type);
        
        const labelDiv = document.createElement('div');
        labelDiv.className = 'furniture-label-3d';
        labelDiv.textContent = item.name;
        
        sourceDiv.appendChild(previewDiv);
        sourceDiv.appendChild(labelDiv);
        
        sourceDiv.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            this.view3D.dragStartX = e.clientX;
            this.view3D.dragStartY = e.clientY;
            this.view3D.isDraggingFrom3DPanel = false;
            this.view3D.draggingFurniture3D = null;
            
            const handleMouseMove = (moveEvent) => {
                const deltaX = Math.abs(moveEvent.clientX - this.view3D.dragStartX);
                const deltaY = Math.abs(moveEvent.clientY - this.view3D.dragStartY);
                
                if (!this.view3D.isDraggingFrom3DPanel && (deltaX > this.view3D.dragThreshold || deltaY > this.view3D.dragThreshold)) {
                    this.view3D.isDraggingFrom3DPanel = true;
                    this.view3D.draggingFurniture3D = item;
                    
                    document.removeEventListener('mousemove', handleMouseMove);
                    document.removeEventListener('mouseup', handleMouseUp);
                    
                    this.start3DFurnitureDrag(item);
                }
            };
            
            const handleMouseUp = () => {
                document.removeEventListener('mousemove', handleMouseMove);
                document.removeEventListener('mouseup', handleMouseUp);
            };
            
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
        });
        
        container.appendChild(sourceDiv);
    }

    getFurnitureEmoji(type) {
        const emojiMap = {
            'bed': '🛏️',
            'sofa': '🛋️',
            'chair': '🪑',
            'table': '🪑',
            'coffeetable': '☕',
            'diningtable': '🍽️',
            'desk': '🖥️',
            'wardrobe': '🚪',
            'bookshelf': '📚',
            'cabinet': '🗄️',
            'refrigerator': '🧊',
            'bathtub': '🛁',
            'toilet': '🚽',
            'sink': '🚰',
            'counter': '🍳',
            'plant': '🌿',
            'mirror': '🪞',
            'armchair': '🪑',
            'lamp': '💡',
            'rug': '🟫',
            'tv': '📺',
            'fireplace': '🔥',
            'kitchenisland': '🍳',
            'stove': '🔥',
            'dishwasher': '🧺',
            'microwave': '📦'
        };
        return emojiMap[type] || '🪑';
    }

    setup3DFurniturePanelListeners() {
        const categoryBtns = document.querySelectorAll('.category-btn-3d');
        categoryBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                categoryBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.render3DFurniturePanel(btn.dataset.category);
            });
        });

        const exitRoomViewBtn = document.getElementById('exitRoomViewBtn');
        if (exitRoomViewBtn) {
            exitRoomViewBtn.addEventListener('click', () => {
                this.exitRoomView();
            });
        }
    }

    start3DFurnitureDrag(furnitureItem) {
        const canvas = this.view3D.renderer?.domElement;
        if (!canvas) return;

        let isPlaced = false;

        const handleCanvasMouseMove = (e) => {
            this.update3DDragPreview(e, furnitureItem);
        };

        const handleCanvasMouseUp = (e) => {
            canvas.removeEventListener('mousemove', handleCanvasMouseMove);
            canvas.removeEventListener('mouseup', handleCanvasMouseUp);
            document.removeEventListener('keydown', handleEscape);
            
            this.view3D.isDraggingFrom3DPanel = false;
            this.view3D.draggingFurniture3D = null;
            
            this.remove3DDragPreview();
            
            this.placeFurnitureAt3DPosition(e, furnitureItem);
        };

        const handleEscape = (e) => {
            if (e.key === 'Escape') {
                canvas.removeEventListener('mousemove', handleCanvasMouseMove);
                canvas.removeEventListener('mouseup', handleCanvasMouseUp);
                document.removeEventListener('keydown', handleEscape);
                
                this.view3D.isDraggingFrom3DPanel = false;
                this.view3D.draggingFurniture3D = null;
                this.remove3DDragPreview();
            }
        };

        canvas.addEventListener('mousemove', handleCanvasMouseMove);
        canvas.addEventListener('mouseup', handleCanvasMouseUp);
        document.addEventListener('keydown', handleEscape);
    }

    update3DDragPreview(e, furnitureItem) {
        const canvas = this.view3D.renderer?.domElement;
        if (!canvas || !this.view3D.scene || !this.view3D.camera) return;

        this.remove3DDragPreview();

        const rect = canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            -((e.clientY - rect.top) / rect.height) * 2 + 1
        );

        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.view3D.camera);

        const floorMeshes = [];
        this.view3D.scene.traverse((obj) => {
            if (obj.userData && obj.userData.type === 'floor') {
                floorMeshes.push(obj);
            }
        });

        const intersects = raycaster.intersectObjects(floorMeshes, false);

        if (intersects.length > 0) {
            const point = intersects[0].point;
            
            const previewMesh = this.create3DFurnitureMesh({
                ...furnitureItem,
                x: point.x - furnitureItem.width * 0.05,
                z: point.z - furnitureItem.depth * 0.05,
                width: furnitureItem.width * 0.1,
                height: furnitureItem.height * 0.1,
                depth: furnitureItem.depth,
                color: furnitureItem.defaultColor,
                uid: 'preview_' + Date.now()
            });

            if (previewMesh) {
                previewMesh.userData.isPreview = true;
                if (previewMesh.material) {
                    previewMesh.material.transparent = true;
                    previewMesh.material.opacity = 0.6;
                }
                if (previewMesh.type === 'Group') {
                    previewMesh.traverse((child) => {
                        if (child.material) {
                            child.material = child.material.clone();
                            child.material.transparent = true;
                            child.material.opacity = 0.6;
                        }
                    });
                }
                this.view3D.scene.add(previewMesh);
            }
        }
    }

    remove3DDragPreview() {
        if (!this.view3D.scene) return;
        
        const toRemove = [];
        this.view3D.scene.traverse((obj) => {
            if (obj.userData && obj.userData.isPreview) {
                toRemove.push(obj);
            }
        });
        
        toRemove.forEach(obj => {
            this.view3D.scene.remove(obj);
        });
    }

    async placeFurnitureAt3DPosition(e, furnitureItem) {
        const canvas = this.view3D.renderer?.domElement;
        if (!canvas || !this.view3D.scene || !this.view3D.camera) return;

        const rect = canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            -((e.clientY - rect.top) / rect.height) * 2 + 1
        );

        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.view3D.camera);

        const floorMeshes = [];
        this.view3D.scene.traverse((obj) => {
            if (obj.userData && obj.userData.type === 'floor') {
                floorMeshes.push(obj);
            }
        });

        const intersects = raycaster.intersectObjects(floorMeshes, false);

        if (intersects.length === 0) {
            return;
        }

        const point = intersects[0].point;
        const floor = intersects[0].object;
        
        const rooms = this.currentFloorplan ? this.currentFloorplan.rooms : [];
        if (rooms.length === 0) return;

        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;

        rooms.forEach(room => {
            minX = Math.min(minX, room.x);
            maxX = Math.max(maxX, room.x + room.width);
            minY = Math.min(minY, room.y);
            maxY = Math.max(maxY, room.y + room.height);
        });

        const centerX2D = (minX + maxX) / 2;
        const centerY2D = (minY + maxY) / 2;
        const scaleFactor = 10;
        const scaleFactor3D = 0.1;

        const x2D = centerX2D + point.x * scaleFactor;
        const y2D = centerY2D + point.z * scaleFactor;

        const width3D = furnitureItem.width * scaleFactor3D;
        const depth3D = furnitureItem.height * scaleFactor3D;
        const height3D = furnitureItem.height3D || 0.8;

        const newFurniture = {
            uid: Date.now(),
            id: furnitureItem.id,
            name: furnitureItem.name,
            type: furnitureItem.type,
            category: furnitureItem.category,
            x: x2D - furnitureItem.width / 2,
            y: y2D - furnitureItem.height / 2,
            width: furnitureItem.width,
            height: furnitureItem.height,
            depth: furnitureItem.height,
            color: furnitureItem.defaultColor,
            shape: furnitureItem.defaultShape,
            scale: 1.0,
            elevation: 0,
            height3D: height3D,
            allowsStacking: furnitureItem.allowsStacking || false,
            stackingRange: furnitureItem.stackingRange || { min: 0, max: 0 }
        };

        const stackingResult = await this.checkFurnitureStacking(newFurniture);
        if (!stackingResult.canPlace) {
            alert(stackingResult.message || '该位置无法放置家具。请调整高度或选择其他位置。');
            return;
        }

        this.placedFurniture.push(newFurniture);
        this.renderPlacedFurniture();

        const mesh = this.create3DFurnitureMesh({
            uid: newFurniture.uid,
            id: newFurniture.id,
            name: newFurniture.name,
            type: newFurniture.type,
            x: point.x - width3D / 2,
            z: point.z - depth3D / 2,
            width: width3D,
            depth: depth3D,
            color: newFurniture.color,
            elevation: newFurniture.elevation,
            height3D: height3D
        });

        if (mesh) {
            this.view3D.scene.add(mesh);
        }

        this.selectFurnitureByUid(newFurniture.uid);
    }

    async checkFurnitureStacking(newFurniture) {
        try {
            const response = await fetch('/api/check-stacking', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    newFurniture: newFurniture,
                    existingFurniture: this.placedFurniture,
                    floorplan: this.currentFloorplan
                })
            });

            const result = await response.json();
            
            let canPlace = true;
            if (result.canPlace !== undefined) {
                canPlace = result.canPlace;
            } else if (result.canStack !== undefined) {
                canPlace = result.canStack;
            }
            
            return {
                canPlace: canPlace,
                message: result.message || '无法放置'
            };
        } catch (error) {
            console.error('检查堆叠失败:', error);
            return {
                canPlace: true,
                message: '检查失败，默认允许放置'
            };
        }
    }

    async updateFurnitureElevation(elevation) {
        if (!this.view3D.selectedFurniture) return;

        const selectedData = this.view3D.selectedFurniture.data;
        const mesh = this.view3D.selectedFurniture.mesh;
        
        const elevationValue = document.getElementById('elevationValue');
        if (elevationValue) {
            elevationValue.textContent = elevation.toFixed(1) + 'm';
        }

        const otherFurniture = this.placedFurniture.filter(f => f.uid !== selectedData.uid);
        
        const tempFurniture = {
            ...selectedData,
            elevation: elevation
        };

        const stackingResult = await this.checkFurnitureStacking(tempFurniture);
        
        if (!stackingResult.canPlace) {
            const elevationSlider = document.getElementById('elevationSlider');
            if (elevationSlider && selectedData.elevation !== undefined) {
                elevationSlider.value = selectedData.elevation;
            }
            if (elevationValue) {
                elevationValue.textContent = (selectedData.elevation || 0).toFixed(1) + 'm';
            }
            alert(stackingResult.message || '该高度与其他家具冲突，无法放置。请调整高度或移动家具位置。');
            return;
        }

        const oldElevation = selectedData.elevation || 0;
        selectedData.elevation = elevation;
        
        if (mesh) {
            mesh.position.y = mesh.position.y - oldElevation + elevation;
        }

        this.renderPlacedFurniture();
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
