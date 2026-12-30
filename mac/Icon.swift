import Cocoa
// Render the same vector mark as web/mark.svg in macOS icon sizes.
for side in [16,32,128,256,512] {
    for multiple in 1...2 {
        let s = side * multiple
        let image = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:s,pixelsHigh:s,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep:image)
        let c = NSGraphicsContext.current!.cgContext
        c.translateBy(x:CGFloat(s)*0.075,y:CGFloat(s)*0.925)
        let m = CGFloat(s)*0.85/48
        c.scaleBy(x:m,y:-m)
        NSColor(srgbRed:0.82,green:0.973,blue:0.36,alpha:1).setFill()
        NSBezierPath(roundedRect:NSRect(x:0,y:0,width:48,height:48),xRadius:11,yRadius:11).fill()
        NSColor(srgbRed:0.063,green:0.157,blue:0.141,alpha:1).setStroke()
        let p = NSBezierPath()
        p.lineWidth=4
        p.lineCapStyle = .round
        p.lineJoinStyle = .round
        p.appendOval(in:NSRect(x:8,y:31,width:8,height:8))
        for stroke in [[(15,32),(23,23),(23,14),(37,14)],[(31,8),(37,14),(31,20)],[(29,31),(36,38)],[(36,31),(29,38)]] {
            for (i,xy) in stroke.enumerated() {
                let point=NSPoint(x:xy.0,y:xy.1)
                if i==0 {p.move(to:point)} else {p.line(to:point)}
            }
        }
        p.stroke()
        NSGraphicsContext.restoreGraphicsState()
        let file = "icon_\(side)x\(side)" + (multiple==2 ? "@2x" : "") + ".png"
        try image.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:CommandLine.arguments[1]).appendingPathComponent(file))
    }
}
