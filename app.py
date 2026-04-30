from flask import Flask, render_template, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/furniture', methods=['GET'])
def get_furniture():
    furniture = [
        {
            'id': 'sofa',
            'name': '沙发',
            'width': 180,
            'height': 80,
            'category': 'living',
            'defaultColor': '#8B4513',
            'availableColors': ['#8B4513', '#A0522D', '#CD853F', '#F4A460', '#2F4F4F', '#4682B4']
        },
        {
            'id': 'armchair',
            'name': '单人沙发',
            'width': 80,
            'height': 80,
            'category': 'living',
            'defaultColor': '#654321',
            'availableColors': ['#654321', '#8B4513', '#A0522D', '#2F4F4F', '#4682B4', '#B22222']
        },
        {
            'id': 'coffeetable',
            'name': '茶几',
            'width': 120,
            'height': 60,
            'category': 'living',
            'defaultColor': '#D2691E',
            'availableColors': ['#D2691E', '#8B4513', '#A0522D', '#F5DEB3', '#E0E0E0']
        },
        {
            'id': 'tvstand',
            'name': '电视柜',
            'width': 200,
            'height': 50,
            'category': 'living',
            'defaultColor': '#2F2F2F',
            'availableColors': ['#2F2F2F', '#8B4513', '#A0522D', '#E0E0E0']
        },
        {
            'id': 'bed',
            'name': '双人床',
            'width': 180,
            'height': 200,
            'category': 'bedroom',
            'defaultColor': '#4682B4',
            'availableColors': ['#4682B4', '#6B8E23', '#CD853F', '#DDA0DD', '#F0E68C']
        },
        {
            'id': 'singlebed',
            'name': '单人床',
            'width': 100,
            'height': 200,
            'category': 'bedroom',
            'defaultColor': '#87CEEB',
            'availableColors': ['#87CEEB', '#98FB98', '#FFB6C1', '#FFFACD', '#E6E6FA']
        },
        {
            'id': 'wardrobe',
            'name': '衣柜',
            'width': 120,
            'height': 60,
            'category': 'bedroom',
            'defaultColor': '#8B4513',
            'availableColors': ['#8B4513', '#A0522D', '#CD853F', '#E0E0E0', '#2F2F2F']
        },
        {
            'id': 'diningtable',
            'name': '餐桌',
            'width': 140,
            'height': 80,
            'category': 'dining',
            'defaultColor': '#D2691E',
            'availableColors': ['#D2691E', '#8B4513', '#F5DEB3', '#E0E0E0']
        },
        {
            'id': 'chair',
            'name': '餐椅',
            'width': 45,
            'height': 45,
            'category': 'dining',
            'defaultColor': '#8B4513',
            'availableColors': ['#8B4513', '#A0522D', '#E0E0E0', '#4682B4', '#B22222']
        },
        {
            'id': 'desk',
            'name': '书桌',
            'width': 120,
            'height': 60,
            'category': 'study',
            'defaultColor': '#8B4513',
            'availableColors': ['#8B4513', '#A0522D', '#E0E0E0', '#2F2F2F']
        },
        {
            'id': 'officechair',
            'name': '办公椅',
            'width': 55,
            'height': 55,
            'category': 'study',
            'defaultColor': '#2F4F4F',
            'availableColors': ['#2F4F4F', '#4682B4', '#B22222', '#E0E0E0']
        },
        {
            'id': 'bookshelf',
            'name': '书架',
            'width': 80,
            'height': 30,
            'category': 'study',
            'defaultColor': '#8B4513',
            'availableColors': ['#8B4513', '#A0522D', '#E0E0E0', '#2F2F2F']
        },
        {
            'id': 'kitchencounter',
            'name': '厨房操作台',
            'width': 180,
            'height': 60,
            'category': 'kitchen',
            'defaultColor': '#E0E0E0',
            'availableColors': ['#E0E0E0', '#F5F5DC', '#8B4513', '#4682B4']
        },
        {
            'id': 'refrigerator',
            'name': '冰箱',
            'width': 70,
            'height': 70,
            'category': 'kitchen',
            'defaultColor': '#E0E0E0',
            'availableColors': ['#E0E0E0', '#C0C0C0', '#2F2F2F', '#FFFAFA']
        },
        {
            'id': 'bathtub',
            'name': '浴缸',
            'width': 160,
            'height': 80,
            'category': 'bathroom',
            'defaultColor': '#FFFAFA',
            'availableColors': ['#FFFAFA', '#E6E6FA', '#FFFACD', '#F0F8FF']
        },
        {
            'id': 'toilet',
            'name': '马桶',
            'width': 40,
            'height': 70,
            'category': 'bathroom',
            'defaultColor': '#FFFAFA',
            'availableColors': ['#FFFAFA', '#E6E6FA']
        }
    ]
    return jsonify(furniture)

@app.route('/api/floorplans', methods=['GET'])
def get_floorplans():
    floorplans = [
        {
            'id': 'studio',
            'name': '单身公寓',
            'width': 600,
            'height': 400,
            'rooms': [
                {'type': 'living', 'x': 50, 'y': 50, 'width': 500, 'height': 300, 'name': '起居空间'}
            ],
            'description': '开放式单身公寓，适合单人居住'
        },
        {
            'id': 'onebedroom',
            'name': '一居室',
            'width': 700,
            'height': 500,
            'rooms': [
                {'type': 'living', 'x': 50, 'y': 50, 'width': 300, 'height': 400, 'name': '客厅'},
                {'type': 'bedroom', 'x': 400, 'y': 50, 'width': 250, 'height': 200, 'name': '卧室'},
                {'type': 'kitchen', 'x': 400, 'y': 300, 'width': 150, 'height': 150, 'name': '厨房'},
                {'type': 'bathroom', 'x': 580, 'y': 300, 'width': 70, 'height': 150, 'name': '卫生间'}
            ],
            'description': '标准一居室，独立卧室、客厅、厨房'
        },
        {
            'id': 'twobedroom',
            'name': '两居室',
            'width': 800,
            'height': 600,
            'rooms': [
                {'type': 'living', 'x': 50, 'y': 50, 'width': 450, 'height': 250, 'name': '客厅'},
                {'type': 'dining', 'x': 50, 'y': 350, 'width': 300, 'height': 200, 'name': '餐厅'},
                {'type': 'bedroom', 'x': 550, 'y': 50, 'width': 200, 'height': 250, 'name': '主卧室'},
                {'type': 'bedroom', 'x': 550, 'y': 350, 'width': 200, 'height': 200, 'name': '次卧室'},
                {'type': 'kitchen', 'x': 380, 'y': 350, 'width': 120, 'height': 200, 'name': '厨房'},
                {'type': 'bathroom', 'x': 50, 'y': 550, 'width': 300, 'height': 50, 'name': '卫生间'}
            ],
            'description': '经典两居室，适合小家庭'
        },
        {
            'id': 'threebedroom',
            'name': '三居室',
            'width': 900,
            'height': 700,
            'rooms': [
                {'type': 'living', 'x': 50, 'y': 50, 'width': 500, 'height': 300, 'name': '客厅'},
                {'type': 'dining', 'x': 50, 'y': 400, 'width': 300, 'height': 250, 'name': '餐厅'},
                {'type': 'bedroom', 'x': 600, 'y': 50, 'width': 250, 'height': 300, 'name': '主卧室'},
                {'type': 'bedroom', 'x': 600, 'y': 400, 'width': 250, 'height': 250, 'name': '次卧室'},
                {'type': 'study', 'x': 400, 'y': 400, 'width': 150, 'height': 250, 'name': '书房'},
                {'type': 'kitchen', 'x': 50, 'y': 650, 'width': 300, 'height': 50, 'name': '厨房'},
                {'type': 'bathroom', 'x': 400, 'y': 650, 'width': 150, 'height': 50, 'name': '卫生间1'},
                {'type': 'bathroom', 'x': 600, 'y': 650, 'width': 250, 'height': 50, 'name': '卫生间2'}
            ],
            'description': '舒适三居室，配有独立书房'
        }
    ]
    return jsonify(floorplans)

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
