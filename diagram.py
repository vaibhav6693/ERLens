"""Recognize closed Chen symbols and straight, centre-aligned connectors."""
import json
import sys
import os
os.environ['OPENCV_IO_MAX_IMAGE_PIXELS']='12000000'
import cv2 as cv
import numpy as np
import pytesseract
from PIL import Image, ImageDraw, ImageFont


def sample():
    image=Image.new('RGB',(1200,580),'white')
    pen=ImageDraw.Draw(image)
    for a,b in [((210,290),(990,290)),((210,90),(210,490)),((990,90),(990,490))]:
        pen.line([a,b],fill='black',width=4)
    for x,y,label in [(210,290,'Student'),(990,290,'Course'),(600,290,'Takes'),
                      (210,90,'Name'),(210,490,'Roll No'),(990,90,'Title'),(990,490,'Credits')]:
        style=dict(fill='white',outline='black',width=4)
        if x==600:
            pen.polygon([(x-150,y),(x,y-92),(x+150,y),(x,y+92)],**style)
        elif y==290:
            pen.rectangle([x-120,y-55,x+120,y+55],**style)
        else:
            pen.ellipse([x-115,y-50,x+115,y+50],**style)
        pen.text((x,y),label,font=ImageFont.load_default(size=31),fill='black',anchor='mm')
    return image


def recognize(mask):
    contours,hierarchy=cv.findContours(mask,cv.RETR_TREE,cv.CHAIN_APPROX_SIMPLE)
    symbols=[]
    for i,c in enumerate(contours):
        x,y,w,h=cv.boundingRect(c)
        if w<45 or h<28 or hierarchy[0,i,3]<0:
            continue
        ratio=cv.contourArea(c)/(w*h)
        corners=len(cv.approxPolyDP(c,.025*cv.arcLength(c,True),True))
        if ratio>.88 and corners==4:
            kind='entity'
        elif .41<ratio<.60 and corners==4:
            kind='relationship'
        elif .66<ratio<.86 and corners>=6:
            kind='attribute'
        else:
            continue
        if len(symbols)>=32:
            raise ValueError('Too many symbols')
        inside=np.zeros((h,w),np.uint8)
        cv.drawContours(inside,[c],0,255,-1,offset=(-x,-y))
        ink=cv.bitwise_and(mask[y:y+h,x:x+w],cv.erode(inside,np.ones((9,9),np.uint8),borderType=cv.BORDER_CONSTANT,borderValue=0))
        crop=cv.resize(255-ink,None,fx=2,fy=2)
        label=pytesseract.image_to_string(crop,config='--psm 7',timeout=4).strip()
        symbols.append(dict(kind=kind,label=label,box=[x,y,w,h]))
    symbols.sort(key=lambda n:(n['box'][0],n['box'][1]))
    for i,s in enumerate(symbols):
        s['id']='n'+str(i+1)
    return symbols


def boundary(node,target):
    x,y,w,h=node['box']
    center=np.array([x+w/2,y+h/2])
    direction=target-center
    u,v=abs(direction)/[w/2,h/2]
    scale={'entity':max(u,v),'attribute':np.hypot(u,v),'relationship':u+v}[node['kind']]
    return center+direction/max(1,scale)


def convert(image):
    gray=cv.cvtColor(image,cv.COLOR_BGR2GRAY)
    mask=cv.threshold(gray,0,255,cv.THRESH_BINARY_INV+cv.THRESH_OTSU)[1]
    nodes=recognize(mask)
    lines=cv.dilate(mask,np.ones((7,7),np.uint8))
    edges=[]
    for i,a in enumerate(nodes):
        for b in nodes[i+1:]:
            if 'entity' not in (a['kind'],b['kind']) or a['kind']==b['kind']:
                continue
            def center(n):
                x,y,w,h=n['box']
                return np.array([x+w/2,y+h/2])
            start=boundary(a,center(b))
            end=boundary(b,center(a))
            if np.linalg.norm(start-end)<6:
                continue
            points=np.linspace(start,end,100).astype(int)
            if np.mean(lines[points[:,1],points[:,0]]>0)>.82:
                edges.append([a['id'],b['id']])
    return dict(width=image.shape[1],height=image.shape[0],nodes=nodes,edges=edges)


if __name__=='__main__':
    if '--sample' in sys.argv:
        sample().save(sys.stdout.buffer,format='PNG')
    else:
        img=cv.imdecode(np.frombuffer(sys.stdin.buffer.read(),np.uint8),cv.IMREAD_COLOR)
        if img is None:
            sys.exit(2)
        print(json.dumps(convert(img)))
