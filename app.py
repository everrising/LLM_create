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
            'availableColors': ['#8B4513', '#A0522D', '#CD853F', '#F4A460', '#2F4F4F', '#4682B4', '#708090', '#696969', '#D2691E', '#BC8F8F', '#8FBC8F', '#B0C4DE'],
            'defaultShape': 'rectangle',
            'availableShapes': ['rectangle', 'rounded', 'lShape'],
            'shapeLabels': {
                'rectangle': '标准长方形',
                'rounded': '圆角形',
                'lShape': 'L形组合'
            },
            'autoScale': True
        },
        {
            'id': 'armchair',
            'name': '单人沙发',
            'width': 80,
            'height': 80,
            'category': 'living',
            'defaultColor': '#654321',
            'availableColors': ['#654321', '#8B4513', '#A0522D', '#2F4F4F', '#4682B4', '#B22222', '#708090', '#DDA0DD', '#98FB98', '#FFB6C1'],
            'defaultShape': 'rounded',
            'availableShapes': ['square', 'rounded', 'circle'],
            'shapeLabels': {
                'square': '正方形',
                'rounded': '圆角形',
                'circle': '圆形'
            },
            'autoScale': True
        },
        {
            'id': 'coffeetable',
            'name': '茶几',
            'width': 120,
            'height': 60,
            'category': 'living',
            'defaultColor': '#D2691E',
            'availableColors': ['#D2691E', '#8B4513', '#A0522D', '#F5DEB3', '#E0E0E0', '#2F2F2F', '#C0C0C0', '#87CEEB', '#FFE4B5'],
            'defaultShape': 'rectangle',
            'availableShapes': ['rectangle', 'rounded', 'ellipse', 'hexagon'],
            'shapeLabels': {
                'rectangle': '长方形',
                'rounded': '圆角形',
                'ellipse': '椭圆形',
                'hexagon': '六边形'
            },
            'autoScale': True
        },
        {
            'id': 'tvstand',
            'name': '电视柜',
            'width': 200,
            'height': 50,
            'category': 'living',
            'defaultColor': '#2F2F2F',
            'availableColors': ['#2F2F2F', '#8B4513', '#A0522D', '#E0E0E0', '#C0C0C0', '#708090', '#FAEBD7'],
            'defaultShape': 'rectangle',
            'availableShapes': ['rectangle', 'rounded'],
            'shapeLabels': {
                'rectangle': '长方形',
                'rounded': '圆角形'
            },
            'autoScale': True
        },
        {
            'id': 'bed',
            'name': '双人床',
            'width': 180,
            'height': 200,
            'category': 'bedroom',
            'defaultColor': '#4682B4',
            'availableColors': ['#4682B4', '#6B8E23', '#CD853F', '#DDA0DD', '#F0E68C', '#FFB6C1', '#E6E6FA', '#FFE4E1', '#B0C4DE', '#F5F5DC'],
            'defaultShape': 'rounded',
            'availableShapes': ['rectangle', 'rounded', 'ellipse'],
            'shapeLabels': {
                'rectangle': '标准长方形',
                'rounded': '圆角形',
                'ellipse': '椭圆形'
            },
            'autoScale': True
        },
        {
            'id': 'singlebed',
            'name': '单人床',
            'width': 100,
            'height': 200,
            'category': 'bedroom',
            'defaultColor': '#87CEEB',
            'availableColors': ['#87CEEB', '#98FB98', '#FFB6C1', '#FFFACD', '#E6E6FA', '#FFE4B5', '#D3D3D3'],
            'defaultShape': 'rounded',
            'availableShapes': ['rectangle', 'rounded'],
            'shapeLabels': {
                'rectangle': '长方形',
                'rounded': '圆角形'
            },
            'autoScale': True
        },
        {
            'id': 'wardrobe',
            'name': '衣柜',
            'width': 120,
            'height': 60,
            'category': 'bedroom',
            'defaultColor': '#8B4513',
            'availableColors': ['#8B4513', '#A0522D', '#CD853F', '#E0E0E0', '#2F2F2F', '#FAEBD7', '#D2B48C'],
            'defaultShape': 'rectangle',
            'availableShapes': ['rectangle', 'lShape', 'uShape'],
            'shapeLabels': {
                'rectangle': '直形衣柜',
                'lShape': 'L形转角',
                'uShape': 'U形组合'
            },
            'autoScale': True
        },
        {
            'id': 'diningtable',
            'name': '餐桌',
            'width': 140,
            'height': 80,
            'category': 'dining',
            'defaultColor': '#D2691E',
            'availableColors': ['#D2691E', '#8B4513', '#F5DEB3', '#E0E0E0', '#C0C0C0', '#FAEBD7', '#FFFAF0'],
            'defaultShape': 'rectangle',
            'availableShapes': ['rectangle', 'rounded', 'circle', 'ellipse'],
            'shapeLabels': {
                'rectangle': '长方形',
                'rounded': '圆角形',
                'circle': '圆形',
                'ellipse': '椭圆形'
            },
            'autoScale': True
        },
        {
            'id': 'chair',
            'name': '餐椅',
            'width': 45,
            'height': 45,
            'category': 'dining',
            'defaultColor': '#8B4513',
            'availableColors': ['#8B4513', '#A0522D', '#E0E0E0', '#4682B4', '#B22222', '#708090', '#DDA0DD', '#98FB98'],
            'defaultShape': 'rounded',
            'availableShapes': ['square', 'rounded', 'circle'],
            'shapeLabels': {
                'square': '正方形',
                'rounded': '圆角形',
                'circle': '圆形'
            },
            'autoScale': True
        },
        {
            'id': 'desk',
            'name': '书桌',
            'width': 120,
            'height': 60,
            'category': 'study',
            'defaultColor': '#8B4513',
            'availableColors': ['#8B4513', '#A0522D', '#E0E0E0', '#2F2F2F', '#708090', '#FAEBD7', '#B0C4DE'],
            'defaultShape': 'rectangle',
            'availableShapes': ['rectangle', 'rounded', 'lShape'],
            'shapeLabels': {
                'rectangle': '直形书桌',
                'rounded': '圆角形',
                'lShape': 'L形转角'
            },
            'autoScale': True
        },
        {
            'id': 'officechair',
            'name': '办公椅',
            'width': 55,
            'height': 55,
            'category': 'study',
            'defaultColor': '#2F4F4F',
            'availableColors': ['#2F4F4F', '#4682B4', '#B22222', '#E0E0E0', '#708090', '#DDA0DD', '#98FB98'],
            'defaultShape': 'circle',
            'availableShapes': ['square', 'rounded', 'circle'],
            'shapeLabels': {
                'square': '方形',
                'rounded': '圆角形',
                'circle': '圆形'
            },
            'autoScale': True
        },
        {
            'id': 'bookshelf',
            'name': '书架',
            'width': 80,
            'height': 30,
            'category': 'study',
            'defaultColor': '#8B4513',
            'availableColors': ['#8B4513', '#A0522D', '#E0E0E0', '#2F2F2F', '#708090', '#FAEBD7'],
            'defaultShape': 'rectangle',
            'availableShapes': ['rectangle', 'lShape'],
            'shapeLabels': {
                'rectangle': '直形书架',
                'lShape': 'L形转角'
            },
            'autoScale': True
        },
        {
            'id': 'kitchencounter',
            'name': '厨房操作台',
            'width': 180,
            'height': 60,
            'category': 'kitchen',
            'defaultColor': '#E0E0E0',
            'availableColors': ['#E0E0E0', '#F5F5DC', '#8B4513', '#4682B4', '#FAEBD7', '#D3D3D3', '#FFFAF0'],
            'defaultShape': 'rectangle',
            'availableShapes': ['rectangle', 'lShape', 'uShape'],
            'shapeLabels': {
                'rectangle': '一字形',
                'lShape': 'L形转角',
                'uShape': 'U形'
            },
            'autoScale': True
        },
        {
            'id': 'refrigerator',
            'name': '冰箱',
            'width': 70,
            'height': 70,
            'category': 'kitchen',
            'defaultColor': '#E0E0E0',
            'availableColors': ['#E0E0E0', '#C0C0C0', '#2F2F2F', '#FFFAFA', '#B0C4DE', '#FAEBD7'],
            'defaultShape': 'rounded',
            'availableShapes': ['rectangle', 'rounded'],
            'shapeLabels': {
                'rectangle': '方形',
                'rounded': '圆角形'
            },
            'autoScale': True
        },
        {
            'id': 'bathtub',
            'name': '浴缸',
            'width': 160,
            'height': 80,
            'category': 'bathroom',
            'defaultColor': '#FFFAFA',
            'availableColors': ['#FFFAFA', '#E6E6FA', '#FFFACD', '#F0F8FF', '#B0C4DE', '#F5F5DC'],
            'defaultShape': 'ellipse',
            'availableShapes': ['rectangle', 'rounded', 'ellipse'],
            'shapeLabels': {
                'rectangle': '长方形',
                'rounded': '圆角形',
                'ellipse': '椭圆形'
            },
            'autoScale': True
        },
        {
            'id': 'toilet',
            'name': '马桶',
            'width': 40,
            'height': 70,
            'category': 'bathroom',
            'defaultColor': '#FFFAFA',
            'availableColors': ['#FFFAFA', '#E6E6FA', '#B0C4DE', '#F5F5DC'],
            'defaultShape': 'rounded',
            'availableShapes': ['rounded', 'ellipse'],
            'shapeLabels': {
                'rounded': '圆角形',
                'ellipse': '椭圆形'
            },
            'autoScale': True
        },
        {
            'id': 'plant',
            'name': '绿植',
            'width': 50,
            'height': 50,
            'category': 'living',
            'defaultColor': '#228B22',
            'availableColors': ['#228B22', '#32CD32', '#90EE90', '#9ACD32', '#6B8E23', '#556B2F'],
            'defaultShape': 'circle',
            'availableShapes': ['circle', 'square', 'hexagon'],
            'shapeLabels': {
                'circle': '圆形盆栽',
                'square': '方形盆栽',
                'hexagon': '六边形盆栽'
            },
            'autoScale': True
        },
        {
            'id': 'cabinet',
            'name': '边柜',
            'width': 100,
            'height': 40,
            'category': 'living',
            'defaultColor': '#8B4513',
            'availableColors': ['#8B4513', '#A0522D', '#2F2F2F', '#E0E0E0', '#FAEBD7', '#708090'],
            'defaultShape': 'rectangle',
            'availableShapes': ['rectangle', 'rounded', 'hexagon'],
            'shapeLabels': {
                'rectangle': '长方形',
                'rounded': '圆角形',
                'hexagon': '六边形'
            },
            'autoScale': True
        },
        {
            'id': 'mirror',
            'name': '镜子',
            'width': 80,
            'height': 60,
            'category': 'bedroom',
            'defaultColor': '#C0C0C0',
            'availableColors': ['#C0C0C0', '#FFD700', '#D2691E', '#2F2F2F', '#E0E0E0'],
            'defaultShape': 'ellipse',
            'availableShapes': ['rectangle', 'rounded', 'ellipse', 'circle'],
            'shapeLabels': {
                'rectangle': '长方形',
                'rounded': '圆角形',
                'ellipse': '椭圆形',
                'circle': '圆形'
            },
            'autoScale': True
        },
        {
            'id': 'sink',
            'name': '洗手台',
            'width': 90,
            'height': 50,
            'category': 'bathroom',
            'defaultColor': '#E0E0E0',
            'availableColors': ['#E0E0E0', '#FFFAFA', '#87CEEB', '#FAEBD7', '#F5F5DC'],
            'defaultShape': 'rounded',
            'availableShapes': ['rectangle', 'rounded', 'ellipse'],
            'shapeLabels': {
                'rectangle': '长方形',
                'rounded': '圆角形',
                'ellipse': '椭圆形'
            },
            'autoScale': True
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
            'description': '开放式单身公寓，适合单人居住',
            'scaleLevel': 'small'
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
            'description': '标准一居室，独立卧室、客厅、厨房',
            'scaleLevel': 'medium'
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
            'description': '经典两居室，适合小家庭',
            'scaleLevel': 'large'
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
            'description': '舒适三居室，配有独立书房',
            'scaleLevel': 'xlarge'
        }
    ]
    return jsonify(floorplans)

@app.route('/api/shapes', methods=['GET'])
def get_shapes():
    shapes = [
        {
            'id': 'rectangle',
            'name': '长方形',
            'description': '标准矩形，最常见的家具形状',
            'icon': '▢'
        },
        {
            'id': 'square',
            'name': '正方形',
            'description': '等宽等高的方形',
            'icon': '□'
        },
        {
            'id': 'rounded',
            'name': '圆角形',
            'description': '带有圆角的矩形，更加柔和',
            'icon': '▢'
        },
        {
            'id': 'circle',
            'name': '圆形',
            'description': '正圆形，适合餐桌、椅子等',
            'icon': '○'
        },
        {
            'id': 'ellipse',
            'name': '椭圆形',
            'description': '椭圆形，适合床、浴缸等',
            'icon': '◯'
        },
        {
            'id': 'lShape',
            'name': 'L形',
            'description': 'L形转角设计，适合沙发、橱柜、书桌等',
            'icon': '⌊'
        },
        {
            'id': 'uShape',
            'name': 'U形',
            'description': 'U形设计，适合厨房操作台、衣柜等',
            'icon': '⌗'
        },
        {
            'id': 'hexagon',
            'name': '六边形',
            'description': '六边形设计，现代简约风格',
            'icon': '⬡'
        }
    ]
    return jsonify(shapes)

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
