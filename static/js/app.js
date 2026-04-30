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
        this.currentFurnitureData = null;
        
        this.draggedFurniture = null;
        this.isDraggingPlaced = false;
        this.dragOffsetX = 0;
        this.dragOffsetY = 0;
        this.draggedSourceIndex = null;
        
        this.init();
    }

    async init() {
        await this.loadData();
        this.setupEventListeners();
        this.setupCategoryFilters();
        this.renderFurniturePanel('all');
        this.drawGrid();
    }

    async loadData() {
        try {
            const [floorplansResponse, furnitureResponse] = await Promise.all([
                fetch('/api/floorplans'),
                fetch('/api/furniture')
            ]);
            
            this.floorplans = await floorplansResponse.json();
            this.furniture = await furnitureResponse.json();
            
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
            this.confirmColorChange();
        });

        document.getElementById('cancelColorBtn').addEventListener('click', () => {
            this.hideColorPicker();
        });

        document.getElementById('colorPickerModal').addEventListener('click', (e) => {
            if (e.target.id === 'colorPickerModal') {
                this.hideColorPicker();
            }
        });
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
        
        const labelDiv = document.createElement('div');
        labelDiv.className = 'furniture-label';
        labelDiv.textContent = item.name;
        
        sourceDiv.appendChild(previewDiv);
        sourceDiv.appendChild(labelDiv);
        
        sourceDiv.addEventListener('mousedown', (e) => this.startDragFromSource(e, item, index));
        
        container.appendChild(sourceDiv);
    }

    startDragFromSource(e, item, index) {
        e.preventDefault();
        e.stopPropagation();
        
        const canvasRect = this.canvas.getBoundingClientRect();
        
        this.draggedFurniture = {
            ...item,
            color: item.defaultColor,
            x: e.clientX - canvasRect.left - item.width / 2,
            y: e.clientY - canvasRect.top - item.height / 2,
            uid: Date.now()
        };
        
        this.draggedSourceIndex = index;
        this.isDraggingPlaced = false;
        
        this.showDragGhost(item, e.clientX, e.clientY);
        
        document.addEventListener('mousemove', this.handleDragMove.bind(this));
        document.addEventListener('mouseup', this.handleDragEnd.bind(this));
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
        ghost.style.backgroundColor = item.defaultColor;
        ghost.style.borderRadius = '4px';
        ghost.style.border = '2px solid rgba(0, 0, 0, 0.2)';
        ghost.style.display = 'flex';
        ghost.style.alignItems = 'center';
        ghost.style.justifyContent = 'center';
        ghost.style.fontSize = '12px';
        ghost.style.color = 'white';
        ghost.style.textShadow = '1px 1px 2px rgba(0, 0, 0, 0.5)';
        ghost.style.fontWeight = 'bold';
        ghost.textContent = item.name;
        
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
        document.removeEventListener('mousemove', this.handleDragMove.bind(this));
        document.removeEventListener('mouseup', this.handleDragEnd.bind(this));
        
        const ghost = document.querySelector('.drag-ghost');
        if (ghost) {
            ghost.remove();
        }
        
        if (!this.draggedFurniture) return;
        
        const canvasRect = this.canvas.getBoundingClientRect();
        const x = e.clientX - canvasRect.left - this.draggedFurniture.width / 2;
        const y = e.clientY - canvasRect.top - this.draggedFurniture.height / 2;
        
        const isOnCanvas = x >= 0 && x <= this.canvas.width - this.draggedFurniture.width &&
                          y >= 0 && y <= this.canvas.height - this.draggedFurniture.height;
        
        if (isOnCanvas && this.currentFloorplan) {
            this.placeFurniture({
                ...this.draggedFurniture,
                x: Math.max(0, Math.min(x, this.canvas.width - this.draggedFurniture.width)),
                y: Math.max(0, Math.min(y, this.canvas.height - this.draggedFurniture.height))
            });
            
            if (this.draggedSourceIndex !== null) {
                this.restoreFurnitureSource(this.draggedSourceIndex);
            }
        }
        
        this.draggedFurniture = null;
        this.draggedSourceIndex = null;
    }

    restoreFurnitureSource(index) {
        const container = document.getElementById('furnitureItems');
        const sources = container.querySelectorAll('.furniture-source');
        const activeCategory = document.querySelector('.category-btn.active').dataset.category;
        
        let itemToRestore = null;
        if (activeCategory === 'all') {
            itemToRestore = this.furniture[index];
        } else {
            const filtered = this.furniture.filter(f => f.category === activeCategory);
            itemToRestore = filtered[index];
        }
        
        if (!itemToRestore) return;
        
        let found = false;
        sources.forEach(source => {
            if (source.dataset.furnitureId === itemToRestore.id) {
                found = true;
            }
        });
        
        if (!found) {
            this.createFurnitureSource(itemToRestore, index);
        }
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
            
            div.addEventListener('mousedown', (e) => this.startDragPlaced(e, index));
            div.addEventListener('click', (e) => {
                if (!this.isDraggingPlaced) {
                    e.stopPropagation();
                    this.showColorPicker(index);
                }
            });
            div.addEventListener('dblclick', (e) => {
                e.stopPropagation();
                this.removePlacedFurniture(index);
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
        
        document.addEventListener('mousemove', this.handleDragPlacedMove.bind(this));
        document.addEventListener('mouseup', this.handleDragPlacedEnd.bind(this));
    }

    handleDragPlacedMove(e) {
        if (!this.isDraggingPlaced || !this.draggedFurniture) return;
        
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

    handleDragPlacedEnd(e) {
        document.removeEventListener('mousemove', this.handleDragPlacedMove.bind(this));
        document.removeEventListener('mouseup', this.handleDragPlacedEnd.bind(this));
        
        setTimeout(() => {
            this.isDraggingPlaced = false;
        }, 100);
        
        const items = this.placedFurnitureContainer.querySelectorAll('.furniture-item');
        items.forEach(item => item.classList.remove('selected'));
        
        this.draggedFurniture = null;
        this.draggedSourceIndex = null;
    }

    showColorPicker(index) {
        this.selectedFurniture = index;
        this.currentFurnitureData = this.placedFurniture[index];
        
        const originalItem = this.furniture.find(f => f.id === this.currentFurnitureData.id);
        if (!originalItem) return;
        
        const container = document.getElementById('colorOptions');
        container.innerHTML = '';
        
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
            
            container.appendChild(option);
        });
        
        document.getElementById('colorPickerModal').style.display = 'flex';
    }

    confirmColorChange() {
        if (this.selectedFurniture === null) return;
        
        const originalItem = this.furniture.find(f => f.id === this.currentFurnitureData.id);
        if (originalItem) {
            this.placedFurniture[this.selectedFurniture].color = originalItem.availableColors[this.selectedColorIndex];
            this.renderPlacedFurniture();
        }
        
        this.hideColorPicker();
    }

    hideColorPicker() {
        document.getElementById('colorPickerModal').style.display = 'none';
        this.selectedFurniture = null;
        this.currentFurnitureData = null;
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
