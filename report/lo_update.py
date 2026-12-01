# Обновляет оглавление (номера страниц) в .docx и экспортирует PDF средствами LibreOffice.
# Запуск интерпретатором Python из состава LibreOffice:
#   "<LibreOffice>/program/python.exe" report/lo_update.py <in.docx> <out.docx> <out.pdf>
import os
import subprocess
import sys
import time

import uno
from com.sun.star.beans import PropertyValue


def pv(name, value):
    p = PropertyValue()
    p.Name = name
    p.Value = value
    return p


def url(path):
    return uno.systemPathToFileUrl(os.path.abspath(path))


src, out_docx, out_pdf = sys.argv[1:4]
soffice = os.path.join(os.path.dirname(sys.executable), 'soffice.exe')
proc = subprocess.Popen([soffice, '--headless', '--invisible', '--norestore', '--nologo',
                         '--accept=socket,host=127.0.0.1,port=2083;urp;'])
local = uno.getComponentContext()
resolver = local.ServiceManager.createInstanceWithContext('com.sun.star.bridge.UnoUrlResolver', local)
ctx = None
for _ in range(60):
    try:
        ctx = resolver.resolve('uno:socket,host=127.0.0.1,port=2083;urp;StarOffice.ComponentContext')
        break
    except Exception:
        time.sleep(1)
if ctx is None:
    sys.exit('LibreOffice не запустился')

desktop = ctx.ServiceManager.createInstanceWithContext('com.sun.star.frame.Desktop', ctx)
doc = desktop.loadComponentFromURL(url(src), '_blank', 0, (pv('Hidden', True),))
# Два прохода: после первого обновления оглавления меняется число страниц
for _ in range(2):
    indexes = doc.getDocumentIndexes()
    for i in range(indexes.getCount()):
        indexes.getByIndex(i).update()
    doc.getTextFields().refresh()
doc.storeToURL(url(out_docx), (pv('FilterName', 'MS Word 2007 XML'),))
doc.storeToURL(url(out_pdf), (pv('FilterName', 'writer_pdf_Export'),))
doc.close(True)
try:
    desktop.terminate()
except Exception:
    pass
proc.wait(timeout=30)
print('OK')
