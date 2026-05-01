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
        document.removeEventListener('mousemove', this.handleDragMove.bind(this));
        document.removeEventListener('mouseup', this.handleDragEnd.bind(this));
        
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
                this.dragOccurred = false;
                this.startDragPlaced(e, index);
            });
            
            div.addEventListener('click', (e) => {
                e.stopPropagation();
                
                if (this.clickTimeout) {
                    clearTimeout(this.clickTimeout);
                    this.clickTimeout = null;
                    return;
                }
                
                this.clickTimeout = setTimeout(() => {
                    if (!this.dragOccurred) {
                        this.showFurnitureModal(index);
                    }
                    this.clickTimeout = null;
                }, this.clickDelay);
            });
            
            div.addEventListener('dblclick', (e) => {
                e.stopPropagation();
                
                if (this.clickTimeout) {
                    clearTimeout(this.clickTimeout);
                    this.clickTimeout = null;
                }
                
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
        document.removeEventListener('mousemove', this.handleDragPlacedMove.bind(this));
        document.removeEventListener('mouseup', this.handleDragPlacedEnd.bind(this));
        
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
