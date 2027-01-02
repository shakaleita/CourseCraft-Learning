import os,sys,tempfile
from pathlib import Path
from fastapi.testclient import TestClient
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
os.environ['APP_DB']=str(Path(tempfile.mkdtemp(prefix='regression-'))/'test.db')
os.environ['OWNER_SETUP_TOKEN']='test-only-setup-token-1234567890123'
# Import a private copy of the app, then put back whatever other test modules loaded.
_previous=sys.modules.pop('main',None)
import main
if _previous is not None:
    sys.modules['main']=_previous
OWNER={'username':'qaowner','password':'DemoPassword123!'}
client=TestClient(main.app)
assert client.post('/api/auth/register',json={**OWNER,'setup_token':os.environ['OWNER_SETUP_TOKEN']}).status_code==201
assert client.post('/api/auth/login',json=OWNER).status_code==200

def course():
    return client.post('/api/items',json={'title':'Testing','instructor':'Example','lessons':3}).json()['id']

def test_blank_student_is_rejected():
    assert client.post('/api/enrol',json={'course_id':course(),'student':'   '}).status_code==422

def test_surrounding_spaces_do_not_create_a_second_enrolment():
    cid=course()
    assert client.post('/api/enrol',json={'course_id':cid,'student':'Ada Example'}).status_code==200
    assert client.post('/api/enrol',json={'course_id':cid,'student':' Ada Example '}).status_code==409
