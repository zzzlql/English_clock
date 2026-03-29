"""
IELTS English Learning Clock Tracker
A personal study tracking application with gamified check-in features
"""

import json
import os
import requests
import shutil
from datetime import datetime, timedelta
from flask import Flask, render_template, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

# Data file path
DATA_DIR = os.path.join(os.path.dirname(__file__), 'static', 'data')
DATA_FILE = os.path.join(DATA_DIR, 'study_data.json')
BACKUP_DIR = os.path.join(DATA_DIR, 'backups')

def ensure_data_dir():
    """Ensure data directory exists"""
    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(BACKUP_DIR, exist_ok=True)

def load_data():
    """Load study data from JSON file"""
    ensure_data_dir()
    if not os.path.exists(DATA_FILE):
        return get_default_data()
    try:
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            return json.load(f)
    except (json.JSONDecodeError, IOError) as e:
        app.logger.error(f"Error loading data: {e}")
        return get_default_data()

def save_data(data):
    """Save study data to JSON file with automatic backup"""
    ensure_data_dir()
    try:
        # Create backup before saving
        if os.path.exists(DATA_FILE):
            backup_file = os.path.join(BACKUP_DIR, f"study_data_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json")
            shutil.copy2(DATA_FILE, backup_file)
            # Keep only last 10 backups
            backups = sorted(os.listdir(BACKUP_DIR))
            if len(backups) > 10:
                os.remove(os.path.join(BACKUP_DIR, backups[0]))

        with open(DATA_FILE, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
    except IOError as e:
        app.logger.error(f"Error saving data: {e}")
        raise

def get_default_data():
    """Get default data structure"""
    return {
        "check_in_history": [],
        "streak": {
            "current": 0,
            "longest": 0,
            "last_check_in": None
        },
        "mistakes": [],
        "stats": {
            "total_check_ins": 0,
            "total_study_minutes": 0,
            "words_learned": 0,
            "questions_answered": 0,
            "correct_answers": 0
        },
        "goals": {
            "daily_study_minutes": 30,
            "weekly_check_ins": 5
        },
        "achievements": []
    }

def validate_stats_update(stats_update):
    """Validate stats update data"""
    if not isinstance(stats_update, dict):
        return False, "Invalid data format"

    for key in stats_update:
        if key not in ['study_minutes', 'words_learned', 'correct_answers']:
            return False, f"Unknown field: {key}"
        if not isinstance(stats_update[key], (int, float)) or stats_update[key] < 0:
            return False, f"Invalid value for {key}: must be non-negative number"

    return True, ""

def validate_mistake_data(mistake):
    """Validate mistake entry data"""
    if not isinstance(mistake, dict):
        return False, "Invalid data format"

    required_fields = ['question', 'user_answer', 'correct_answer']
    for field in required_fields:
        if field not in mistake or not isinstance(mistake[field], str):
            return False, f"Missing or invalid field: {field}"

    return True, ""

def calculate_streak(check_in_history):
    """Calculate current and longest streak"""
    if not check_in_history:
        return 0, 0

    dates = sorted([datetime.strptime(d, '%Y-%m-%d').date() for d in check_in_history])
    today = datetime.now().date()

    current_streak = 0
    expected_date = today

    for date in reversed(dates):
        if date == expected_date or date == expected_date - timedelta(days=1):
            if date == expected_date:
                current_streak += 1
                expected_date = date - timedelta(days=1)
            elif date == expected_date - timedelta(days=1):
                current_streak += 1
                expected_date = date
        else:
            break

    longest_streak = 1
    temp_streak = 1

    for i in range(1, len(dates)):
        if dates[i] - dates[i-1] == timedelta(days=1):
            temp_streak += 1
            longest_streak = max(longest_streak, temp_streak)
        else:
            temp_streak = 1

    return current_streak, longest_streak

@app.route('/')
def index():
    """Render main page"""
    return render_template('index.html')

@app.route('/api/data', methods=['GET'])
def get_data():
    """Get all study data"""
    try:
        data = load_data()
        current, longest = calculate_streak(data['check_in_history'])
        data['streak']['current'] = current
        data['streak']['longest'] = longest
        return jsonify(data)
    except Exception as e:
        app.logger.error(f"Error fetching data: {e}")
        return jsonify({'success': False, 'error': '获取数据失败'}), 500

@app.route('/api/checkin', methods=['POST'])
def check_in():
    """Record daily check-in"""
    try:
        data = load_data()
        today = datetime.now().strftime('%Y-%m-%d')

        if today not in data['check_in_history']:
            data['check_in_history'].append(today)
            data['stats']['total_check_ins'] += 1

            current, longest = calculate_streak(data['check_in_history'])
            data['streak']['current'] = current
            data['streak']['longest'] = max(data['streak']['longest'], longest)
            data['streak']['last_check_in'] = today

            new_achievements = check_achievements(data)

            save_data(data)

            return jsonify({
                'success': True,
                'message': '打卡成功！',
                'streak': current,
                'new_achievements': new_achievements,
                'check_in_date': today
            })
        else:
            return jsonify({
                'success': False,
                'message': '今天已经打卡过了',
                'streak': data['streak']['current']
            })
    except Exception as e:
        app.logger.error(f"Error during check-in: {e}")
        return jsonify({'success': False, 'error': '打卡失败，请重试'}), 500

def check_achievements(data):
    """Check and unlock new achievements"""
    new_achievements = []
    achievements = data['achievements']
    stats = data['stats']
    streak = data['streak']['current']

    achievement_list = [
        {'id': 'first_checkin', 'name': '初次打卡', 'desc': '完成第一次打卡', 'condition': lambda d: d['stats']['total_check_ins'] >= 1},
        {'id': 'streak_3', 'name': '三日连击', 'desc': '连续打卡 3 天', 'condition': lambda d: d['streak']['current'] >= 3},
        {'id': 'streak_7', 'name': '周坚持者', 'desc': '连续打卡 7 天', 'condition': lambda d: d['streak']['current'] >= 7},
        {'id': 'streak_14', 'name': '半月冠军', 'desc': '连续打卡 14 天', 'condition': lambda d: d['streak']['current'] >= 14},
        {'id': 'streak_30', 'name': '月度传奇', 'desc': '连续打卡 30 天', 'condition': lambda d: d['streak']['current'] >= 30},
        {'id': 'checkin_10', 'name': '十次成就', 'desc': '累计打卡 10 次', 'condition': lambda d: d['stats']['total_check_ins'] >= 10},
        {'id': 'checkin_50', 'name': '五十次里程碑', 'desc': '累计打卡 50 次', 'condition': lambda d: d['stats']['total_check_ins'] >= 50},
        {'id': 'checkin_100', 'name': '百日学士', 'desc': '累计打卡 100 次', 'condition': lambda d: d['stats']['total_check_ins'] >= 100},
    ]

    for achievement in achievement_list:
        if achievement['id'] not in achievements and achievement['condition'](data):
            achievements.append(achievement['id'])
            new_achievements.append({
                'id': achievement['id'],
                'name': achievement['name'],
                'desc': achievement['desc']
            })

    return new_achievements

@app.route('/api/mistake', methods=['POST'])
def add_mistake():
    """Add a mistake to the notebook"""
    try:
        data = load_data()
        mistake = request.json

        is_valid, error_msg = validate_mistake_data(mistake)
        if not is_valid:
            return jsonify({'success': False, 'error': error_msg}), 400

        mistake_entry = {
            'id': datetime.now().strftime('%Y%m%d%H%M%S%f'),
            'question': mistake.get('question', ''),
            'user_answer': mistake.get('user_answer', ''),
            'correct_answer': mistake.get('correct_answer', ''),
            'explanation': mistake.get('explanation', ''),
            'category': mistake.get('category', 'general'),
            'created_at': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
            'reviewed': False,
            'review_count': 0
        }

        data['mistakes'].append(mistake_entry)
        data['stats']['questions_answered'] += 1
        save_data(data)

        return jsonify({'success': True, 'message': '已添加到错题本'})
    except Exception as e:
        app.logger.error(f"Error adding mistake: {e}")
        return jsonify({'success': False, 'error': '添加失败，请重试'}), 500

@app.route('/api/mistakes', methods=['GET'])
def get_mistakes():
    """Get all mistakes"""
    try:
        data = load_data()
        return jsonify(data['mistakes'])
    except Exception as e:
        app.logger.error(f"Error fetching mistakes: {e}")
        return jsonify({'success': False, 'error': '获取错题本失败'}), 500

@app.route('/api/mistake/<mistake_id>', methods=['DELETE'])
def delete_mistake(mistake_id):
    """Delete a mistake"""
    try:
        data = load_data()
        original_count = len(data['mistakes'])
        data['mistakes'] = [m for m in data['mistakes'] if m['id'] != mistake_id]

        if len(data['mistakes']) == original_count:
            return jsonify({'success': False, 'error': '错题不存在'}), 404

        save_data(data)
        return jsonify({'success': True, 'message': '已删除'})
    except Exception as e:
        app.logger.error(f"Error deleting mistake: {e}")
        return jsonify({'success': False, 'error': '删除失败'}), 500

@app.route('/api/mistake/<mistake_id>/review', methods=['POST'])
def review_mistake(mistake_id):
    """Mark a mistake as reviewed"""
    try:
        data = load_data()
        found = False
        for mistake in data['mistakes']:
            if mistake['id'] == mistake_id:
                mistake['reviewed'] = True
                mistake['review_count'] += 1
                found = True
                break

        if not found:
            return jsonify({'success': False, 'error': '错题不存在'}), 404

        save_data(data)
        return jsonify({'success': True, 'message': '已标记为已复习'})
    except Exception as e:
        app.logger.error(f"Error reviewing mistake: {e}")
        return jsonify({'success': False, 'error': '更新失败'}), 500

@app.route('/api/stats', methods=['POST'])
def update_stats():
    """Update study statistics"""
    try:
        data = load_data()
        stats_update = request.json

        is_valid, error_msg = validate_stats_update(stats_update)
        if not is_valid:
            return jsonify({'success': False, 'error': error_msg}), 400

        if 'study_minutes' in stats_update:
            data['stats']['total_study_minutes'] += int(stats_update['study_minutes'])
        if 'words_learned' in stats_update:
            data['stats']['words_learned'] += int(stats_update['words_learned'])
        if 'correct_answers' in stats_update:
            data['stats']['correct_answers'] += int(stats_update['correct_answers'])
            data['stats']['questions_answered'] += 1

        save_data(data)
        return jsonify({'success': True, 'stats': data['stats']})
    except Exception as e:
        app.logger.error(f"Error updating stats: {e}")
        return jsonify({'success': False, 'error': '更新失败，请重试'}), 500

@app.route('/api/achievements', methods=['GET'])
def get_achievements():
    """Get all achievements"""
    try:
        data = load_data()

        all_achievements = [
            {'id': 'first_checkin', 'name': '初次打卡', 'desc': '完成第一次打卡', 'icon': '🎉'},
            {'id': 'streak_3', 'name': '三日连击', 'desc': '连续打卡 3 天', 'icon': '🔥'},
            {'id': 'streak_7', 'name': '周坚持者', 'desc': '连续打卡 7 天', 'icon': '⭐'},
            {'id': 'streak_14', 'name': '半月冠军', 'desc': '连续打卡 14 天', 'icon': '🏆'},
            {'id': 'streak_30', 'name': '月度传奇', 'desc': '连续打卡 30 天', 'icon': '👑'},
            {'id': 'checkin_10', 'name': '十次成就', 'desc': '累计打卡 10 次', 'icon': '💪'},
            {'id': 'checkin_50', 'name': '五十次里程碑', 'desc': '累计打卡 50 次', 'icon': '🌟'},
            {'id': 'checkin_100', 'name': '百日学士', 'desc': '累计打卡 100 次', 'icon': '🎓'},
        ]

        unlocked = data['achievements']

        return jsonify({
            'unlocked': [{'id': a, 'unlocked': True} for a in unlocked],
            'all': all_achievements
        })
    except Exception as e:
        app.logger.error(f"Error fetching achievements: {e}")
        return jsonify({'success': False, 'error': '获取成就失败'}), 500


@app.route('/api/lookup-word', methods=['GET'])
def lookup_word():
    """Lookup word definition from dictionary APIs"""
    try:
        word = request.args.get('word', '').strip()

        if not word or len(word) > 100:
            return jsonify({'success': False, 'error': '请输入有效的单词'}), 400

        # Local fallback dictionary for common IELTS words
        local_dict = {
            'hello': {'phonetic': '/həˈloʊ/', 'definition': 'int. 你好；喂；打招呼'},
            'world': {'phonetic': '/wɜːrld/', 'definition': 'n. 世界；地球'},
            'example': {'phonetic': '/ɪɡˈzæmpəl/', 'definition': 'n. 例子；榜样'},
            'ielts': {'phonetic': '/ˈaɪ.ɛlts/', 'definition': 'n. 雅思（国际英语水平测试系统）'},
            'study': {'phonetic': '/ˈstʌdi/', 'definition': 'v. 学习；研究'},
            'english': {'phonetic': '/ˈɪŋɡlɪʃ/', 'definition': 'n. 英语；英国人'},
            'learning': {'phonetic': '/ˈlɜːrnɪŋ/', 'definition': 'n. 学习；学问'},
            'vocabulary': {'phonetic': '/voʊˈkæbjəleri/', 'definition': 'n. 词汇；词汇量'},
            'grammar': {'phonetic': '/ˈɡræmər/', 'definition': 'n. 语法；语法书'},
            'reading': {'phonetic': '/ˈriːdɪŋ/', 'definition': 'n. 阅读；读物'},
            'writing': {'phonetic': '/ˈraɪtɪŋ/', 'definition': 'n. 写作；书写'},
            'listening': {'phonetic': '/ˈlɪsnɪŋ/', 'definition': 'n. 听；倾听'},
            'speaking': {'phonetic': '/ˈspiːkɪŋ/', 'definition': 'v. 说话；演讲'},
            'language': {'phonetic': '/ˈlæŋɡwɪdʒ/', 'definition': 'n. 语言；术语'},
            'word': {'phonetic': '/wɜːrd/', 'definition': 'n. 单词；话语'},
            'sentence': {'phonetic': '/ˈsentəns/', 'definition': 'n. 句子；判决'},
            'meaning': {'phonetic': '/ˈmiːnɪŋ/', 'definition': 'n. 意义；含义'},
            'pronunciation': {'phonetic': '/prəˌnʌnsiˈeɪʃən/', 'definition': 'n. 发音；读法'},
            'definition': {'phonetic': '/ˌdefɪˈnɪʃən/', 'definition': 'n. 定义；释义'},
            'translate': {'phonetic': '/trænzˈleɪt/', 'definition': 'v. 翻译；转化'},
            'understand': {'phonetic': '/ˌʌndərˈstænd/', 'definition': 'v. 理解；懂'},
            'knowledge': {'phonetic': '/ˈnɒlɪdʒ/', 'definition': 'n. 知识；学问'},
            'practice': {'phonetic': '/ˈpræktɪs/', 'definition': 'n. 练习；实践'},
            'improve': {'phonetic': '/ɪmˈpruːv/', 'definition': 'v. 改善；增进'},
            'skill': {'phonetic': '/skɪl/', 'definition': 'n. 技能；技巧'},
            'test': {'phonetic': '/test/', 'definition': 'n. 测试；试验'},
            'exam': {'phonetic': '/ɪɡˈzæm/', 'definition': 'n. 考试；测验'},
            'question': {'phonetic': '/ˈkwestʃən/', 'definition': 'n. 问题；疑问'},
            'answer': {'phonetic': '/ˈænsər/', 'definition': 'n. 答案；回答'},
            'correct': {'phonetic': '/kəˈrekt/', 'definition': 'adj. 正确的；恰当的'},
            'mistake': {'phonetic': '/mɪˈsteɪk/', 'definition': 'n. 错误；误会'},
            'error': {'phonetic': '/ˈerər/', 'definition': 'n. 错误；差错'},
            'daily': {'phonetic': '/ˈdeɪli/', 'definition': 'adj. 每日的；日常的'},
            'check': {'phonetic': '/tʃek/', 'definition': 'v. 检查；核对'},
            'in': {'phonetic': '/ɪn/', 'definition': 'prep. 在...里面；在...时期内'},
            'book': {'phonetic': '/bʊk/', 'definition': 'n. 书；书籍；本子'},
        }

        # Check local dictionary first for instant lookup
        word_lower = word.lower()
        if word_lower in local_dict:
            entry = local_dict[word_lower]
            examples = [
                {'en': f'Hello, everyone!', 'zh': '大家好！'},
                {'en': f'This is a {word}.', 'zh': f'这是一个{entry["definition"].split("；")[0]}'}
            ] if word_lower in ['hello'] else []

            return jsonify({
                'success': True,
                'source': 'local',
                'phonetic': entry['phonetic'],
                'definition': entry['definition'],
                'examples': examples
            })

        try:
            # Try Free Dictionary API for phonetic and examples
            dict_url = f'https://api.dictionaryapi.dev/api/v2/entries/en/{word}'
            dict_response = requests.get(dict_url, timeout=10)

            phonetic = ''
            examples = []

            if dict_response.ok:
                entries = dict_response.json()
                if isinstance(entries, list) and len(entries) > 0:
                    entry = entries[0]
                    phonetic = entry.get('phonetic', '')
                    if not phonetic and entry.get('phonetics'):
                        for p in entry['phonetics']:
                            if p.get('text'):
                                phonetic = p['text']
                                break

                    # Get examples
                    for meaning in entry.get('meanings', []):
                        for definition in meaning.get('definitions', []):
                            example = definition.get('example', '')
                            if example and len(examples) < 3:
                                examples.append({'en': example})

            # Try YouDao API for Chinese translation
            youdao_url = f'https://dict.youdao.com/suggest?num=1&ver=3.0&doctype=json&cache=false&le=en&q={word}'
            youdao_response = requests.get(youdao_url, timeout=10)
            chinese_definition = ''

            if youdao_response.ok:
                youdao_data = youdao_response.json()
                if youdao_data and youdao_data.get('data') and youdao_data['data'].get('entries'):
                    entries = youdao_data['data']['entries']
                    if entries:
                        chinese_definition = entries[0].get('explain', '')

            # If we have either phonetic or Chinese definition
            if chinese_definition or examples:
                return jsonify({
                    'success': True,
                    'source': 'youdao+freedict',
                    'phonetic': phonetic or '',
                    'definition': chinese_definition or '暂无中文释义',
                    'examples': examples
                })

            return jsonify({'success': False, 'error': f'未找到单词 "{word}"，请检查拼写'}), 404

        except requests.exceptions.Timeout:
            app.logger.error(f"Dictionary API timeout for word: {word}")
            return jsonify({'success': False, 'error': '查询超时，请重试'}), 504
        except requests.exceptions.RequestException as e:
            app.logger.error(f"Dictionary API error: {e}")
            if word_lower in local_dict:
                entry = local_dict[word_lower]
                return jsonify({
                    'success': True,
                    'source': 'local (offline)',
                    'phonetic': entry['phonetic'],
                    'definition': entry['definition'],
                    'examples': []
                })
            return jsonify({'success': False, 'error': '网络请求失败，请检查网络连接'}), 503
    except Exception as e:
        app.logger.error(f"Lookup error: {e}")
        return jsonify({'success': False, 'error': '查询失败，请重试'}), 500


@app.route('/api/export', methods=['GET'])
def export_data():
    """Export study data as JSON"""
    try:
        data = load_data()
        current, longest = calculate_streak(data['check_in_history'])
        data['streak']['current'] = current
        data['streak']['longest'] = longest

        from flask import send_file
        import io

        json_data = json.dumps(data, ensure_ascii=False, indent=2)
        bytes_io = io.BytesIO(json_data.encode('utf-8'))

        return send_file(
            bytes_io,
            mimetype='application/json',
            as_attachment=True,
            download_name=f"study_data_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
        )
    except Exception as e:
        app.logger.error(f"Export error: {e}")
        return jsonify({'success': False, 'error': '导出失败'}), 500


@app.route('/api/report', methods=['GET'])
def generate_report():
    """Generate weekly study report"""
    try:
        data = load_data()
        today = datetime.now().date()
        week_ago = today - timedelta(days=7)

        # Count check-ins this week
        week_checkins = sum(1 for d in data['check_in_history']
                           if datetime.strptime(d, '%Y-%m-%d').date() >= week_ago)

        stats = data['stats']
        current_streak = data['streak']['current']

        report = {
            'period': f"{week_ago} to {today}",
            'week_checkins': week_checkins,
            'current_streak': current_streak,
            'total_checkins': stats['total_check_ins'],
            'total_study_minutes': stats['total_study_minutes'],
            'words_learned': stats['words_learned'],
            'questions_answered': stats['questions_answered'],
            'correct_answers': stats['correct_answers'],
            'accuracy': round(stats['correct_answers'] / max(stats['questions_answered'], 1) * 100, 2),
            'achievements_count': len(data['achievements']),
            'mistakes_count': len(data['mistakes'])
        }

        return jsonify({'success': True, 'report': report})
    except Exception as e:
        app.logger.error(f"Report generation error: {e}")
        return jsonify({'success': False, 'error': '生成报告失败'}), 500


if __name__ == '__main__':
    print("\n🚀 IELTS English Learning Clock Tracker")
    print("=" * 40)
    print("Starting server...")
    print("Open http://localhost:5000 in your browser\n")
    app.run(debug=True, host='0.0.0.0', port=5000)
