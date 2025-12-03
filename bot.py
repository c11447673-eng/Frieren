from flask import Flask, render_template, request, jsonify, send_from_directory
from flask_socketio import SocketIO, emit, join_room, leave_room
from flask_cors import CORS
import json
import os
from datetime import datetime
import time
from collections import defaultdict
import hashlib

app = Flask(__name__)
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'tu-clave-secreta-super-segura-cambiar-en-produccion')
CORS(app)
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')

SERVER_START_TIME = int(time.time())

records = []
comments = defaultdict(list)
votes = defaultdict(lambda: {'approve': 0, 'reject': 0, 'report': 0})
user_votes = defaultdict(dict)
user_reports = defaultdict(set)
chat_messages = []
active_users = set()

RATE_LIMITS = {
    'record': 300,
    'comment': 300,
    'vote': 60,
    'chat': 30
}

last_action_time = defaultdict(dict)

def get_client_ip():
    if request.headers.get('X-Forwarded-For'):
        return request.headers.get('X-Forwarded-For').split(',')[0]
    return request.remote_addr

def check_rate_limit(action_type, user_ip, custom_cooldown=None):
    cooldown = custom_cooldown if custom_cooldown else RATE_LIMITS.get(action_type, 60)
    current_time = time.time()
    last_time = last_action_time[user_ip].get(action_type, 0)
    
    if current_time - last_time < cooldown:
        remaining = int(cooldown - (current_time - last_time))
        return False, remaining
    
    last_action_time[user_ip][action_type] = current_time
    return True, 0

def generate_record_id():
    timestamp = str(time.time())
    return hashlib.md5(timestamp.encode()).hexdigest()[:12]

@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/index.html')
def index_html():
    return send_from_directory('.', 'index.html')

@app.route('/discover.html')
def discover():
    return send_from_directory('.', 'discover.html')

@app.route('/stats.html')
def stats():
    return send_from_directory('.', 'stats.html')

@app.route('/css/<path:filename>')
def serve_css(filename):
    return send_from_directory('css', filename)

@app.route('/js/<path:filename>')
def serve_js(filename):
    return send_from_directory('js', filename)

@app.route('/assets/<path:filename>')
def serve_assets(filename):
    return send_from_directory('assets', filename)

@app.route('/manifest.json')
def serve_manifest():
    return send_from_directory('.', 'manifest.json')

@app.route('/health')
def health():
    return jsonify({
        'status': 'ok',
        'serverStartTime': SERVER_START_TIME,
        'timestamp': int(time.time()),
        'records_count': len(records),
        'active_users': len(active_users)
    })

@app.route('/api/records', methods=['GET'])
def get_records():
    country = request.args.get('country', 'PE')
    filtered_records = [r for r in records if r.get('country') == country]
    
    for record in filtered_records:
        record_id = record['id']
        record['votes'] = votes[record_id]
        record['comments_count'] = len(comments[record_id])
    
    return jsonify({
        'success': True,
        'records': filtered_records,
        'total': len(filtered_records)
    })

@app.route('/api/records', methods=['POST'])
def create_record():
    user_ip = get_client_ip()
    can_proceed, remaining = check_rate_limit('record', user_ip)
    
    if not can_proceed:
        return jsonify({
            'success': False,
            'error': f'Debes esperar {remaining} segundos antes de crear otro registro'
        }), 429
    
    data = request.json
    
    required_fields = ['nombres', 'apellidos', 'departamento', 'distrito', 'edad']
    for field in required_fields:
        if not data.get(field):
            return jsonify({
                'success': False,
                'error': f'El campo {field} es requerido'
            }), 400
    
    record_id = generate_record_id()
    
    new_record = {
        'id': record_id,
        'nombres': data['nombres'],
        'apellidos': data['apellidos'],
        'departamento': data['departamento'],
        'distrito': data['distrito'],
        'edad': int(data['edad']),
        'ocupacion': data.get('ocupacion', ''),
        'ets': data.get('ets', 'No'),
        'tiempoRelacion': data.get('tiempoRelacion', ''),
        'periodoInfidelidad': data.get('periodoInfidelidad', ''),
        'datosAdicionales': data.get('datosAdicionales', ''),
        'pruebas': data.get('pruebas', ''),
        'foto': data.get('foto', ''),
        'instagram': data.get('instagram', ''),
        'allowFieldEdits': data.get('allowFieldEdits', False),
        'commentCooldown': int(data.get('commentCooldown', 3600000)),
        'country': data.get('country', 'PE'),
        'created_at': datetime.now().isoformat(),
        'created_by_ip': user_ip
    }
    
    records.append(new_record)
    
    votes[record_id] = {'approve': 0, 'reject': 0, 'report': 0}
    
    socketio.emit('new_record', new_record, broadcast=True)
    
    return jsonify({
        'success': True,
        'record': new_record,
        'message': 'Registro creado exitosamente'
    }), 201

@app.route('/api/records/<record_id>', methods=['GET'])
def get_record(record_id):
    record = next((r for r in records if r['id'] == record_id), None)
    
    if not record:
        return jsonify({
            'success': False,
            'error': 'Registro no encontrado'
        }), 404
    
    record_data = record.copy()
    record_data['votes'] = votes[record_id]
    record_data['comments'] = comments[record_id]
    
    return jsonify({
        'success': True,
        'record': record_data
    })

@app.route('/api/records/<record_id>/vote', methods=['POST'])
def vote_record(record_id):
    user_ip = get_client_ip()
    can_proceed, remaining = check_rate_limit('vote', user_ip)
    
    if not can_proceed:
        return jsonify({
            'success': False,
            'error': f'Debes esperar {remaining} segundos antes de votar nuevamente'
        }), 429
    
    data = request.json
    vote_type = data.get('type')
    
    if vote_type not in ['approve', 'reject', 'report']:
        return jsonify({
            'success': False,
            'error': 'Tipo de voto inválido'
        }), 400
    
    record = next((r for r in records if r['id'] == record_id), None)
    if not record:
        return jsonify({
            'success': False,
            'error': 'Registro no encontrado'
        }), 404
    
    previous_vote = user_votes[user_ip].get(record_id)
    
    if previous_vote == vote_type:
        votes[record_id][vote_type] -= 1
        del user_votes[user_ip][record_id]
        action = 'removed'
    else:
        if previous_vote:
            votes[record_id][previous_vote] -= 1
        
        votes[record_id][vote_type] += 1
        user_votes[user_ip][record_id] = vote_type
        action = 'added'
    
    if vote_type == 'report':
        if action == 'added':
            user_reports[user_ip].add(record_id)
        else:
            user_reports[user_ip].discard(record_id)
    
    socketio.emit('vote_update', {
        'record_id': record_id,
        'votes': votes[record_id]
    }, broadcast=True)
    
    return jsonify({
        'success': True,
        'votes': votes[record_id],
        'action': action
    })

@app.route('/api/records/<record_id>/comments', methods=['POST'])
def add_comment(record_id):
    user_ip = get_client_ip()
    
    record = next((r for r in records if r['id'] == record_id), None)
    if not record:
        return jsonify({
            'success': False,
            'error': 'Registro no encontrado'
        }), 404
    
    cooldown_ms = record.get('commentCooldown', 3600000)
    cooldown_seconds = cooldown_ms / 1000
    
    can_proceed, remaining = check_rate_limit(f'comment_{record_id}', user_ip, cooldown_seconds)
    
    if not can_proceed:
        minutes = remaining // 60
        seconds = remaining % 60
        time_str = f'{minutes} minutos y {seconds} segundos' if minutes > 0 else f'{seconds} segundos'
        
        return jsonify({
            'success': False,
            'error': f'Debes esperar {time_str} antes de comentar nuevamente en este caso'
        }), 429
    
    data = request.json
    comment_text = data.get('comment', '').strip()
    
    if not comment_text:
        return jsonify({
            'success': False,
            'error': 'El comentario no puede estar vacío'
        }), 400
    
    new_comment = {
        'id': generate_record_id(),
        'text': comment_text,
        'proofs': data.get('proofs', ''),
        'created_at': datetime.now().isoformat(),
        'user_ip': user_ip
    }
    
    comments[record_id].append(new_comment)
    
    socketio.emit('new_comment', {
        'record_id': record_id,
        'comment': new_comment
    }, broadcast=True)
    
    return jsonify({
        'success': True,
        'comment': new_comment
    }), 201

@socketio.on('connect')
def handle_connect():
    session_id = request.sid
    active_users.add(session_id)
    
    emit('chat_history', {
        'messages': chat_messages[-50:]
    })
    
    emit('user_count', {
        'count': len(active_users)
    }, broadcast=True)

@socketio.on('disconnect')
def handle_disconnect():
    session_id = request.sid
    active_users.discard(session_id)
    
    emit('user_count', {
        'count': len(active_users)
    }, broadcast=True)

@socketio.on('chat_message')
def handle_chat_message(data):
    user_ip = get_client_ip()
    can_proceed, remaining = check_rate_limit('chat', user_ip)
    
    if not can_proceed:
        emit('chat_error', {
            'error': f'Debes esperar {remaining} segundos antes de enviar otro mensaje'
        })
        return
    
    message_text = data.get('message', '').strip()
    country = data.get('country', 'PE')
    
    if not message_text or len(message_text) > 500:
        emit('chat_error', {
            'error': 'Mensaje inválido (máximo 500 caracteres)'
        })
        return
    
    new_message = {
        'id': generate_record_id(),
        'message': message_text,
        'country': country,
        'timestamp': datetime.now().isoformat(),
        'user_ip': user_ip
    }
    
    chat_messages.append(new_message)
    
    if len(chat_messages) > 1000:
        chat_messages.pop(0)
    
    emit('chat_message', new_message, broadcast=True)

@socketio.on('join_country')
def handle_join_country(data):
    country = data.get('country', 'PE')
    join_room(country)
    
    emit('joined_country', {
        'country': country,
        'message': f'Te has unido al chat de {country}'
    })

@socketio.on('leave_country')
def handle_leave_country(data):
    country = data.get('country', 'PE')
    leave_room(country)

@app.route('/api/stats', methods=['GET'])
def get_stats():
    country = request.args.get('country', 'PE')
    country_records = [r for r in records if r.get('country') == country]
    
    total_records = len(country_records)
    total_votes = sum(
        votes[r['id']]['approve'] + votes[r['id']]['reject'] 
        for r in country_records
    )
    total_reports = sum(
        votes[r['id']]['report'] 
        for r in country_records
    )
    total_comments = sum(len(comments[r['id']]) for r in country_records)
    
    age_distribution = defaultdict(int)
    for record in country_records:
        age = record.get('edad', 0)
        if age < 25:
            age_distribution['18-24'] += 1
        elif age < 35:
            age_distribution['25-34'] += 1
        elif age < 45:
            age_distribution['35-44'] += 1
        else:
            age_distribution['45+'] += 1
    
    departamento_distribution = defaultdict(int)
    for record in country_records:
        dept = record.get('departamento', 'Desconocido')
        departamento_distribution[dept] += 1
    
    return jsonify({
        'success': True,
        'stats': {
            'total_records': total_records,
            'total_votes': total_votes,
            'total_reports': total_reports,
            'total_comments': total_comments,
            'active_users': len(active_users),
            'age_distribution': dict(age_distribution),
            'departamento_distribution': dict(departamento_distribution)
        }
    })

@app.errorhandler(404)
def not_found(e):
    return jsonify({
        'success': False,
        'error': 'Recurso no encontrado'
    }), 404

@app.errorhandler(500)
def server_error(e):
    return jsonify({
        'success': False,
        'error': 'Error interno del servidor'
    }), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    socketio.run(app, host='0.0.0.0', port=port, debug=True)