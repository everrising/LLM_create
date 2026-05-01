from flask import Flask, render_template, jsonify, request
from flask_cors import CORS
import os
import json
import re
import random

app = Flask(__name__)
CORS(app)

OPENAI_API_KEY = os.environ.get('OPENAI_API_KEY', '')
OPENAI_API_BASE = os.environ.get('OPENAI_API_BASE', 'https://api.openai.com/v1')

def call_llm(prompt, system_prompt=None):
    if not OPENAI_API_KEY:
        return generate_mock_response(prompt)
    
    try:
        import openai
        client = openai.OpenAI(api_key=OPENAI_API_KEY, base_url=OPENAI_API_BASE)
        
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})
        
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=messages,
            temperature=0.7,
            max_tokens=1000
        )
        
        return response.choices[0].message.content
    except Exception as e:
        print(f"LLM调用出错: {e}")
        return generate_mock_response(prompt)

def generate_mock_response(prompt):
    prompt_lower = prompt.lower()
    
    rooms = []
    furniture = []
    
    room_type_map = {
        '客厅': 'living',
        '卧室': 'bedroom',
        '厨房': 'kitchen',
        '卫生间': 'bathroom',
        '餐厅': 'dining',
        '书房': 'study',
        '主卧': 'bedroom',
        '次卧': 'bedroom',
        '厨房': 'kitchen',
        '浴室': 'bathroom',
        '洗手间': 'bathroom'
    }
    
    room_types = []
    for name, type_id in room_type_map.items():
        if name in prompt:
            room_types.append(type_id)
    
    if not room_types:
        if '单身公寓' in prompt or 'studio' in prompt_lower:
            room_types = ['living']
        elif '一居室' in prompt:
            room_types = ['living', 'bedroom', 'kitchen', 'bathroom']
        elif '两居室' in prompt:
            room_types = ['living', 'dining', 'bedroom', 'bedroom', 'kitchen', 'bathroom']
        elif '三居室' in prompt:
            room_types = ['living', 'dining', 'bedroom', 'bedroom', 'study', 'kitchen', 'bathroom', 'bathroom']
        else:
            room_types = ['living', 'bedroom', 'kitchen', 'bathroom']
    
    total_rooms = len(room_types)
    canvas_width = 950
    canvas_height = 750
    margin = 50
    
    cols = 2 if total_rooms > 2 else 1
    rows = (total_rooms + cols - 1) // cols
    
    room_width = (canvas_width - margin * 2 - 20) // cols
    room_height = (canvas_height - margin * 2 - 20) // rows
    
    for i, room_type in enumerate(room_types):
        col = i % cols
        row = i // cols
        
        room_name_map = {
            'living': '客厅',
            'bedroom': '卧室',
            'kitchen': '厨房',
            'bathroom': '卫生间',
            'dining': '餐厅',
            'study': '书房'
        }
        
        room_name = room_name_map.get(room_type, '房间')
        if room_type == 'bedroom' and room_types.count('bedroom') > 1:
            idx = room_types[:i].count('bedroom') + 1
            room_name = f"{'主' if idx == 1 else '次'}卧室"
        if room_type == 'bathroom' and room_types.count('bathroom') > 1:
            idx = room_types[:i].count('bathroom') + 1
            room_name = f"卫生间{idx}"
        
        room = {
            'type': room_type,
            'name': room_name,
            'x': margin + col * (room_width + 10),
            'y': margin + row * (room_height + 10),
            'width': room_width,
            'height': room_height
        }
        rooms.append(room)
    
    furniture_map = {
        'living': [
            {'id': 'sofa', 'name': '沙发', 'x_ratio': 0.1, 'y_ratio': 0.5},
            {'id': 'coffeetable', 'name': '茶几', 'x_ratio': 0.3, 'y_ratio': 0.5},
            {'id': 'tvstand', 'name': '电视柜', 'x_ratio': 0.6, 'y_ratio': 0.2}
        ],
        'bedroom': [
            {'id': 'bed', 'name': '双人床', 'x_ratio': 0.3, 'y_ratio': 0.3},
            {'id': 'wardrobe', 'name': '衣柜', 'x_ratio': 0.1, 'y_ratio': 0.7}
        ],
        'kitchen': [
            {'id': 'kitchencounter', 'name': '厨房操作台', 'x_ratio': 0.2, 'y_ratio': 0.2},
            {'id': 'refrigerator', 'name': '冰箱', 'x_ratio': 0.7, 'y_ratio': 0.6}
        ],
        'bathroom': [
            {'id': 'bathtub', 'name': '浴缸', 'x_ratio': 0.2, 'y_ratio': 0.2},
            {'id': 'toilet', 'name': '马桶', 'x_ratio': 0.6, 'y_ratio': 0.5},
            {'id': 'sink', 'name': '洗手台', 'x_ratio': 0.3, 'y_ratio': 0.7}
        ],
        'dining': [
            {'id': 'diningtable', 'name': '餐桌', 'x_ratio': 0.3, 'y_ratio': 0.3},
            {'id': 'chair', 'name': '餐椅', 'x_ratio': 0.1, 'y_ratio': 0.5}
        ],
        'study': [
            {'id': 'desk', 'name': '书桌', 'x_ratio': 0.2, 'y_ratio': 0.3},
            {'id': 'officechair', 'name': '办公椅', 'x_ratio': 0.5, 'y_ratio': 0.4},
            {'id': 'bookshelf', 'name': '书架', 'x_ratio': 0.7, 'y_ratio': 0.2}
        ]
    }
    
    uid_counter = 1
    for room in rooms:
        room_type = room['type']
        furniture_list = furniture_map.get(room_type, [])
        
        for item in furniture_list:
            furniture.append({
                'id': item['id'],
                'name': item['name'],
                'x': room['x'] + int(room['width'] * item['x_ratio']),
                'y': room['y'] + int(room['height'] * item['y_ratio']),
                'uid': uid_counter,
                'scaleFactor': 0.8
            })
            uid_counter += 1
    
    return json.dumps({
        'success': True,
        'floorplan': {
            'id': 'ai_generated',
            'name': 'AI生成户型',
            'rooms': rooms
        },
        'furniture': furniture
    }, ensure_ascii=False)

def parse_room_description(text):
    floorplan = {
        'id': 'ai_generated',
        'name': 'AI生成户型',
        'rooms': []
    }
    
    furniture = []
    
    room_patterns = [
        (r'(\d+)\s*个?\s*(客厅|起居室)', 'living'),
        (r'(\d+)\s*个?\s*(卧室|卧房)', 'bedroom'),
        (r'(\d+)\s*个?\s*(厨房)', 'kitchen'),
        (r'(\d+)\s*个?\s*(卫生间|厕所|洗手间|浴室)', 'bathroom'),
        (r'(\d+)\s*个?\s*(餐厅)', 'dining'),
        (r'(\d+)\s*个?\s*(书房|书房)', 'study'),
    ]
    
    room_counts = {}
    for pattern, room_type in room_patterns:
        match = re.search(pattern, text)
        if match:
            count = int(match.group(1))
            room_counts[room_type] = count
    
    if not room_counts:
        if '单身公寓' in text or 'studio' in text.lower():
            room_counts = {'living': 1}
        elif '一居室' in text or '1室' in text:
            room_counts = {'living': 1, 'bedroom': 1, 'kitchen': 1, 'bathroom': 1}
        elif '两居室' in text or '2室' in text:
            room_counts = {'living': 1, 'bedroom': 2, 'kitchen': 1, 'bathroom': 1, 'dining': 1}
        elif '三居室' in text or '3室' in text:
            room_counts = {'living': 1, 'bedroom': 2, 'study': 1, 'kitchen': 1, 'bathroom': 2, 'dining': 1}
        else:
            room_counts = {'living': 1, 'bedroom': 1, 'kitchen': 1, 'bathroom': 1}
    
    room_name_map = {
        'living': '客厅',
        'bedroom': '卧室',
        'kitchen': '厨房',
        'bathroom': '卫生间',
        'dining': '餐厅',
        'study': '书房'
    }
    
    total_rooms = sum(room_counts.values())
    canvas_width = 950
    canvas_height = 750
    margin = 50
    
    cols = min(3, total_rooms)
    rows = (total_rooms + cols - 1) // cols
    
    room_width = (canvas_width - margin * 2 - 20) // cols
    room_height = (canvas_height - margin * 2 - 20) // rows
    
    room_idx = 0
    for room_type, count in room_counts.items():
        for i in range(count):
            col = room_idx % cols
            row = room_idx // cols
            
            base_name = room_name_map.get(room_type, '房间')
            if count > 1:
                if room_type == 'bedroom':
                    name = f"{'主' if i == 0 else '次'}卧室"
                elif room_type == 'bathroom':
                    name = f"卫生间{i+1}"
                else:
                    name = f"{base_name}{i+1}"
            else:
                name = base_name
            
            room = {
                'type': room_type,
                'name': name,
                'x': margin + col * (room_width + 10),
                'y': margin + row * (room_height + 10),
                'width': room_width,
                'height': room_height
            }
            floorplan['rooms'].append(room)
            room_idx += 1
    
    furniture_map = {
        'living': [
            {'id': 'sofa', 'name': '沙发', 'defaultColor': '#8B4513', 'defaultShape': 'rectangle', 'originalWidth': 180, 'originalHeight': 80},
            {'id': 'coffeetable', 'name': '茶几', 'defaultColor': '#D2691E', 'defaultShape': 'rectangle', 'originalWidth': 120, 'originalHeight': 60},
            {'id': 'tvstand', 'name': '电视柜', 'defaultColor': '#2F2F2F', 'defaultShape': 'rectangle', 'originalWidth': 200, 'originalHeight': 50},
            {'id': 'plant', 'name': '绿植', 'defaultColor': '#228B22', 'defaultShape': 'circle', 'originalWidth': 50, 'originalHeight': 50}
        ],
        'bedroom': [
            {'id': 'bed', 'name': '双人床', 'defaultColor': '#4682B4', 'defaultShape': 'rounded', 'originalWidth': 180, 'originalHeight': 200},
            {'id': 'wardrobe', 'name': '衣柜', 'defaultColor': '#8B4513', 'defaultShape': 'rectangle', 'originalWidth': 120, 'originalHeight': 60},
            {'id': 'mirror', 'name': '镜子', 'defaultColor': '#C0C0C0', 'defaultShape': 'ellipse', 'originalWidth': 80, 'originalHeight': 60}
        ],
        'kitchen': [
            {'id': 'kitchencounter', 'name': '厨房操作台', 'defaultColor': '#E0E0E0', 'defaultShape': 'rectangle', 'originalWidth': 180, 'originalHeight': 60},
            {'id': 'refrigerator', 'name': '冰箱', 'defaultColor': '#E0E0E0', 'defaultShape': 'rounded', 'originalWidth': 70, 'originalHeight': 70}
        ],
        'bathroom': [
            {'id': 'bathtub', 'name': '浴缸', 'defaultColor': '#FFFAFA', 'defaultShape': 'ellipse', 'originalWidth': 160, 'originalHeight': 80},
            {'id': 'toilet', 'name': '马桶', 'defaultColor': '#FFFAFA', 'defaultShape': 'rounded', 'originalWidth': 40, 'originalHeight': 70},
            {'id': 'sink', 'name': '洗手台', 'defaultColor': '#E0E0E0', 'defaultShape': 'rounded', 'originalWidth': 90, 'originalHeight': 50}
        ],
        'dining': [
            {'id': 'diningtable', 'name': '餐桌', 'defaultColor': '#D2691E', 'defaultShape': 'rectangle', 'originalWidth': 140, 'originalHeight': 80},
            {'id': 'chair', 'name': '餐椅', 'defaultColor': '#8B4513', 'defaultShape': 'rounded', 'originalWidth': 45, 'originalHeight': 45}
        ],
        'study': [
            {'id': 'desk', 'name': '书桌', 'defaultColor': '#8B4513', 'defaultShape': 'rectangle', 'originalWidth': 120, 'originalHeight': 60},
            {'id': 'officechair', 'name': '办公椅', 'defaultColor': '#2F4F4F', 'defaultShape': 'circle', 'originalWidth': 55, 'originalHeight': 55},
            {'id': 'bookshelf', 'name': '书架', 'defaultColor': '#8B4513', 'defaultShape': 'rectangle', 'originalWidth': 80, 'originalHeight': 30}
        ]
    }
    
    uid_counter = 1
    for room in floorplan['rooms']:
        room_type = room['type']
        furniture_list = furniture_map.get(room_type, [])
        
        positions = [
            (0.15, 0.2), (0.5, 0.2), (0.15, 0.6), (0.5, 0.6)
        ]
        
        for i, item in enumerate(furniture_list):
            if i >= len(positions):
                break
            x_ratio, y_ratio = positions[i]
            
            scale = 0.7
            width = int(item['originalWidth'] * scale)
            height = int(item['originalHeight'] * scale)
            
            furniture.append({
                'uid': uid_counter,
                'id': item['id'],
                'name': item['name'],
                'x': room['x'] + int(room['width'] * x_ratio),
                'y': room['y'] + int(room['height'] * y_ratio),
                'width': width,
                'height': height,
                'color': item['defaultColor'],
                'shape': item['defaultShape'],
                'originalWidth': item['originalWidth'],
                'originalHeight': item['originalHeight'],
                'scaleFactor': scale
            })
            uid_counter += 1
    
    return {
        'success': True,
        'floorplan': floorplan,
        'furniture': furniture
    }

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

@app.route('/api/generate-room', methods=['POST'])
def generate_room():
    try:
        data = request.get_json()
        description = data.get('description', '')
        
        if not description:
            return jsonify({'success': False, 'error': '请提供房间描述'})
        
        result = parse_room_description(description)
        
        return jsonify(result)
    except Exception as e:
        print(f"生成房间出错: {e}")
        return jsonify({'success': False, 'error': str(e)})

@app.route('/api/3d-view', methods=['POST'])
def get_3d_view():
    try:
        data = request.get_json()
        floorplan = data.get('floorplan', {})
        furniture = data.get('furniture', [])
        
        room_3d_data = []
        furniture_3d_data = []
        
        scale_factor = 0.1
        
        rooms = floorplan.get('rooms', [])
        
        if not rooms:
            return jsonify({
                'success': False,
                'error': '没有房间数据'
            })
        
        min_x = float('inf')
        max_x = float('-inf')
        min_y = float('inf')
        max_y = float('-inf')
        
        for room in rooms:
            rx = room.get('x', 0)
            ry = room.get('y', 0)
            rw = room.get('width', 0)
            rh = room.get('height', 0)
            
            min_x = min(min_x, rx)
            max_x = max(max_x, rx + rw)
            min_y = min(min_y, ry)
            max_y = max(max_y, ry + rh)
        
        center_x_2d = (min_x + max_x) / 2
        center_y_2d = (min_y + max_y) / 2
        
        for room in rooms:
            rx = room.get('x', 0)
            ry = room.get('y', 0)
            rw = room.get('width', 0)
            rh = room.get('height', 0)
            
            centered_x = (rx - center_x_2d) * scale_factor
            centered_z = (ry - center_y_2d) * scale_factor
            
            room_3d_data.append({
                'id': room.get('type', 'room'),
                'name': room.get('name', '房间'),
                'type': room.get('type', 'living'),
                'x': centered_x,
                'y': 0,
                'z': centered_z,
                'width': rw * scale_factor,
                'height': 2.5,
                'depth': rh * scale_factor,
                'color': get_room_color_hex(room.get('type', 'living'))
            })
        
        furniture_3d_map = {
            'sofa': {'type': 'sofa', 'height': 0.8, 'color': '#8B4513'},
            'armchair': {'type': 'chair', 'height': 0.9, 'color': '#654321'},
            'coffeetable': {'type': 'table', 'height': 0.4, 'color': '#D2691E'},
            'tvstand': {'type': 'cabinet', 'height': 0.5, 'color': '#2F2F2F'},
            'bed': {'type': 'bed', 'height': 0.5, 'color': '#4682B4'},
            'singlebed': {'type': 'bed', 'height': 0.5, 'color': '#87CEEB'},
            'wardrobe': {'type': 'wardrobe', 'height': 2.2, 'color': '#8B4513'},
            'diningtable': {'type': 'table', 'height': 0.75, 'color': '#D2691E'},
            'chair': {'type': 'chair', 'height': 0.9, 'color': '#8B4513'},
            'desk': {'type': 'desk', 'height': 0.75, 'color': '#8B4513'},
            'officechair': {'type': 'chair', 'height': 1.0, 'color': '#2F4F4F'},
            'bookshelf': {'type': 'bookshelf', 'height': 2.0, 'color': '#8B4513'},
            'kitchencounter': {'type': 'counter', 'height': 0.9, 'color': '#E0E0E0'},
            'refrigerator': {'type': 'refrigerator', 'height': 1.8, 'color': '#E0E0E0'},
            'bathtub': {'type': 'bathtub', 'height': 0.6, 'color': '#FFFAFA'},
            'toilet': {'type': 'toilet', 'height': 0.8, 'color': '#FFFAFA'},
            'sink': {'type': 'sink', 'height': 0.8, 'color': '#E0E0E0'},
            'plant': {'type': 'plant', 'height': 1.2, 'color': '#228B22'},
            'cabinet': {'type': 'cabinet', 'height': 0.8, 'color': '#8B4513'},
            'mirror': {'type': 'mirror', 'height': 1.5, 'color': '#C0C0C0'}
        }
        
        for item in furniture:
            furniture_id = item.get('id', '')
            furniture_info = furniture_3d_map.get(furniture_id, {
                'type': 'box',
                'height': 0.8,
                'color': '#888888'
            })
            
            fx = item.get('x', 0)
            fy = item.get('y', 0)
            fw = item.get('width', 0)
            fh = item.get('height', 0)
            
            centered_x = (fx - center_x_2d) * scale_factor
            centered_z = (fy - center_y_2d) * scale_factor
            
            furniture_3d_data.append({
                'uid': item.get('uid', 0),
                'id': furniture_id,
                'name': item.get('name', '家具'),
                'type': furniture_info.get('type', 'box'),
                'x': centered_x,
                'y': 0,
                'z': centered_z,
                'width': fw * scale_factor,
                'height': furniture_info.get('height', 0.8),
                'depth': fh * scale_factor,
                'color': item.get('color', furniture_info.get('color', '#888888')),
                'shape': item.get('shape', 'rectangle')
            })
        
        return jsonify({
            'success': True,
            'rooms': room_3d_data,
            'furniture': furniture_3d_data,
            'scaleFactor': scale_factor
        })
    except Exception as e:
        print(f"生成3D视图数据出错: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)})

def get_room_color_hex(room_type):
    colors = {
        'living': '#4CAF50',
        'bedroom': '#2196F3',
        'kitchen': '#FF9800',
        'bathroom': '#9C27B0',
        'dining': '#FF5722',
        'study': '#607D8B'
    }
    return colors.get(room_type, '#9E9E9E')

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
